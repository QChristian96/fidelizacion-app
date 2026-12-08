import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { BottomSheet } from '../../components/BottomSheet'
import { Alert, FormField, LoadingMessage, inputClassName, primaryButtonClassName, secondaryButtonClassName } from '../../components/ui'
import { executeCatalogMutation, isDefinitiveInputError, listRewardCatalog, listPendingRedemptions } from '../../integrations/supabase/rpc'
import type { CatalogMutation, CatalogReward, PendingRedemption, RewardCatalog } from '../../integrations/supabase/rpc'

type Editor = { kind: 'create' } | { kind: 'update' | 'replenish'; reward: CatalogReward } | { kind: 'deliver' | 'reverse'; redemption: PendingRedemption }
type Props = { businessId: string; userId: string; visible: boolean; canManage: boolean; hasInitial: boolean; initialStock: number | undefined; initialVersion: number | undefined; canDeliver: boolean; operating: boolean; beginOperation: () => boolean; endOperation: () => void; onSaved: () => Promise<void> }
const maxInteger = 2147483647
const message = (e: unknown) => e instanceof Error ? e.message : 'No pudimos confirmar la operación.'
function readPending(key: string): CatalogMutation | null {
  const raw = localStorage.getItem(key)
  if (!raw) return null
  const v = JSON.parse(raw) as CatalogMutation
  if (!v || !['create','update','replenish','deliver','reverse'].includes(v.kind)) throw new Error('No pudimos leer la solicitud pendiente. Solicita asistencia.')
  return v
}
export function OwnerRewardCatalog({ businessId, userId, visible, canManage, hasInitial, initialStock, initialVersion, canDeliver, operating, beginOperation, endOperation, onSaved }: Props) {
  const storageKey = 'fideliza.ev03.owner.' + userId + '.' + businessId
  const [catalog, setCatalog] = useState<RewardCatalog | null>(null)
  const [deliveries, setDeliveries] = useState<PendingRedemption[] | null>(null)
  const [error, setError] = useState('')
  const [deliveryError, setDeliveryError] = useState('')
  const [notice, setNotice] = useState('')
  const [editor, setEditor] = useState<Editor | null>(null)
  const [initialStorage] = useState(() => {
    try { return { pending: readPending(storageKey), error: '' } }
    catch (e) { return { pending: null, error: message(e) } }
  })
  const [pending, setPending] = useState<CatalogMutation | null>(initialStorage.pending)
  const [storageError, setStorageError] = useState(initialStorage.error)
  const [saving, setSaving] = useState(false)
  const [revision, setRevision] = useState(0)
  const [name, setName] = useState('')
  const [cost, setCost] = useState('')
  const [quantity, setQuantity] = useState('')
  const [active, setActive] = useState(true)
  const [reason, setReason] = useState('')
  const busy = useRef(false)
  useEffect(() => {
    if (!visible) return
    let live = true
    if (canManage && hasInitial) {
      listRewardCatalog(businessId).then(value => { if (live) { setCatalog(value); setError('') } }).catch(e => { if (live) { setCatalog(null); setError(message(e)) } })
    }
    listPendingRedemptions(businessId).then(value => { if (live) { setDeliveries(value); setDeliveryError('') } }).catch(e => { if (live) { setDeliveries(null); setDeliveryError(message(e)) } })
    return () => { live = false }
  }, [businessId, visible, canManage, hasInitial, initialStock, initialVersion, revision])
  function inspectStorage() {
    try { const value = readPending(storageKey); setPending(value); setStorageError(''); return value }
    catch (e) { setStorageError(message(e)); throw e }
  }
  useEffect(() => {
    if (!visible) return
    function sync() {
      try { setPending(readPending(storageKey)); setStorageError('') } catch (e) { setStorageError(message(e)) }
    }
    function onStorage(event: StorageEvent) { if (event.key === storageKey || event.key === null) sync() }
    window.addEventListener('storage', onStorage)
    window.addEventListener('focus', sync)
    return () => { window.removeEventListener('storage', onStorage); window.removeEventListener('focus', sync) }
  }, [visible, storageKey])
  function open(value: Editor) {
    try { if (inspectStorage()) return } catch { return }
    setNotice('')
    setEditor(value)
    setName('reward' in value ? value.reward.name : '')
    setCost('reward' in value ? String(value.reward.cost) : '')
    setActive('reward' in value ? value.reward.is_active : true)
    setQuantity(value.kind === 'create' ? '0' : '')
    setReason('')
  }
  async function execute(request: CatalogMutation, retry: boolean) {
    if (busy.current || !beginOperation()) return
    busy.current = true
    setSaving(true)
    setNotice('')
    let sent = false
    async function run() {
      const stored = inspectStorage()
      if (retry ? JSON.stringify(stored) !== JSON.stringify(request) : !!stored) throw new Error('La solicitud pendiente cambió. Revisa antes de continuar.')
      if (!retry) { localStorage.setItem(storageKey, JSON.stringify(request)); setPending(request) }
      sent = true
      await executeCatalogMutation(businessId, request)
      if (JSON.stringify(readPending(storageKey)) === JSON.stringify(request)) localStorage.removeItem(storageKey)
      inspectStorage()
      setEditor(null)
      setNotice('Operación confirmada.')
      setRevision(n => n + 1)
      await onSaved()
    }
    try {
      if (navigator.locks) await navigator.locks.request(storageKey, run)
      else await run()
    } catch (e) {
      if (sent && !retry && isDefinitiveInputError(e)) {
        try { if (JSON.stringify(readPending(storageKey)) === JSON.stringify(request)) localStorage.removeItem(storageKey); inspectStorage() } catch { /* preserve pending */ }
      }
      setNotice(message(e))
      setRevision(n => n + 1)
    } finally { busy.current = false; setSaving(false); endOperation() }
  }
  function submit(event: FormEvent) {
    event.preventDefault()
    if (!editor || pending || storageError) return
    const key = crypto.randomUUID()
    let request: CatalogMutation
    if (editor.kind === 'create') request = { kind: 'create', name: name.trim(), cost: Number(cost), stock: Number(quantity), key }
    else if (editor.kind === 'update') request = { kind: 'update', id: editor.reward.id, versionId: editor.reward.version_id, name: name.trim(), cost: Number(cost), active: editor.reward.is_initial || active, key }
    else if (editor.kind === 'replenish') request = { kind: 'replenish', id: editor.reward.id, quantity: Number(quantity), key }
    else if (editor.kind === 'deliver') request = { kind: 'deliver', id: editor.redemption.redemption_id }
    else if (editor.kind === 'reverse') request = { kind: 'reverse', id: editor.redemption.redemption_id, reason: reason.trim(), key }
    else return
    void execute(request, false)
  }
  const blocked = operating || saving || !!pending || !!storageError
  const pendingLabel = pending?.kind === 'create' ? 'Crear premio' : pending?.kind === 'update' ? 'Editar premio' : pending?.kind === 'replenish' ? 'Reponer inventario' : pending?.kind === 'deliver' ? 'Confirmar entrega' : 'Corregir canje'
  const title = editor?.kind === 'create' ? 'Nuevo premio' : editor?.kind === 'update' ? 'Editar premio' : editor?.kind === 'replenish' ? 'Reponer inventario' : editor?.kind === 'deliver' ? 'Confirmar entrega' : 'Corregir canje'
  return <div className="space-y-3">
    {storageError && <Alert tone="error">{storageError}</Alert>}
    {pending && <section className="space-y-2 rounded-xl border border-amber-300 bg-white p-3"><Alert tone="warning">Hay una solicitud sin confirmar: {pendingLabel}. Reintenta la misma operación antes de iniciar otra.</Alert><button type="button" className={primaryButtonClassName+' w-full'} disabled={operating || saving || !!storageError} onClick={() => void execute(pending, true)}>Reintentar solicitud</button></section>}
    {notice && <p role="status" className="rounded-xl border border-fidelia-line bg-white p-3 text-sm">{notice}</p>}
    <section className="space-y-3 rounded-[20px] border border-fidelia-line bg-white p-4">
      <div className="flex items-center justify-between gap-2"><h2 className="text-lg font-bold">Mis premios</h2>{canManage && hasInitial && catalog && <button type="button" className={primaryButtonClassName} disabled={blocked} onClick={() => open({kind:'create'})}>Nuevo</button>}</div>
      {!hasInitial ? <p className="text-sm">Primero configura tu tarjeta.</p> : !canManage ? <p className="text-sm">El catálogo no está disponible en el estado actual del negocio.</p> : error ? <Alert tone="error">{error}</Alert> : !catalog ? <LoadingMessage/> : catalog.rewards.map(reward => <article key={reward.id} className="space-y-2 border-t border-fidelia-line pt-3">
        <div className="flex items-center justify-between gap-2"><div className="min-w-0"><h3 className="break-words font-bold">{reward.name}</h3><p className="text-sm text-fidelia-muted">{reward.cost} sellos · {reward.available_quantity} disponibles</p></div><span className="shrink-0 text-xs font-semibold">{!reward.is_active ? 'Oculto' : reward.available_quantity === 0 ? 'Agotado' : 'Visible'}</span></div>
        <div className="grid grid-cols-2 gap-2"><button type="button" className={secondaryButtonClassName} disabled={blocked} onClick={() => open({kind:'update',reward})}>Editar</button>{!reward.is_initial && <button type="button" className={secondaryButtonClassName} disabled={blocked} onClick={() => open({kind:'replenish',reward})}>Reponer</button>}</div>
        {reward.is_initial && <p className="text-xs text-fidelia-muted">Premio inicial · reposición en el control inferior.</p>}
      </article>)}
    </section>
    <section className="space-y-3 rounded-[20px] border border-fidelia-line bg-white p-4">
      <div className="flex items-center justify-between gap-2"><h2 className="text-lg font-bold">Por entregar</h2><button type="button" className={secondaryButtonClassName} disabled={operating} onClick={() => setRevision(n => n+1)}>Actualizar</button></div>
      {deliveryError ? <Alert tone="error">{deliveryError}</Alert> : !deliveries ? <LoadingMessage/> : deliveries.length === 0 ? <p className="text-sm text-fidelia-muted">No hay premios pendientes.</p> : deliveries.map(redemption => <article key={redemption.redemption_id} className="space-y-2 border-t border-fidelia-line pt-3"><h3 className="break-words font-bold">{redemption.reward_name}</h3><p className="text-sm text-fidelia-muted">{redemption.receipt} · {redemption.branch_name} · {redemption.cost} sellos</p><p className="text-xs text-fidelia-muted">{new Date(redemption.confirmed_at).toLocaleString('es-PE')}</p><div className="grid grid-cols-2 gap-2"><button type="button" className={primaryButtonClassName} disabled={blocked || !canDeliver} onClick={() => open({kind:'deliver',redemption})}>Entregar</button><button type="button" className={secondaryButtonClassName} disabled={blocked} onClick={() => open({kind:'reverse',redemption})}>Corregir</button></div></article>)}
    </section>
    <BottomSheet open={visible && !!editor && (!pending || saving)} title={title} dismissOnBackdrop={!saving} onClose={() => { if (!busy.current) setEditor(null) }}>
      {editor && <form className="space-y-3" onSubmit={submit}>
        {notice && <Alert tone="warning">{notice}</Alert>}
        <fieldset disabled={blocked} className="space-y-3">
          {(editor.kind === 'create' || editor.kind === 'update') && <><FormField label="Nombre del premio"><input className={inputClassName} required minLength={2} maxLength={120} value={name} onChange={e => setName(e.target.value)}/></FormField><FormField label="Sellos necesarios" hint={editor.kind === 'update' && catalog?.cost_locked ? 'Protegidos por afiliaciones anteriores.' : undefined}><input className={inputClassName} type="number" min={1} max={maxInteger} step={1} required disabled={editor.kind === 'update' && !!catalog?.cost_locked} value={cost} onChange={e => setCost(e.target.value)}/></FormField>{editor.kind === 'update' && !editor.reward.is_initial && <label className="flex min-h-12 items-center gap-3"><input type="checkbox" checked={active} onChange={e => setActive(e.target.checked)}/>Visible para clientes</label>}</>}
          {(editor.kind === 'create' || editor.kind === 'replenish') && <FormField label={editor.kind === 'create' ? 'Inventario inicial' : 'Unidades para agregar'}><input className={inputClassName} type="number" inputMode="numeric" min={editor.kind === 'create' ? 0 : 1} max={maxInteger} step={1} required value={quantity} onChange={e => setQuantity(e.target.value)}/></FormField>}
          {editor.kind === 'deliver' && <p>¿Confirmas la entrega de {editor.redemption.reward_name}? No se descontarán sellos nuevamente.</p>}
          {editor.kind === 'reverse' && <><Alert tone="warning">Se devolverán {editor.redemption.cost} sellos y una unidad al inventario. Esta corrección quedará registrada.</Alert><FormField label="Motivo"><textarea className={inputClassName} required minLength={3} maxLength={500} value={reason} onChange={e => setReason(e.target.value)}/></FormField></>}
          <button type="submit" className={primaryButtonClassName+' w-full'} disabled={blocked}>{saving ? 'Confirmando…' : 'Confirmar'}</button>
        </fieldset>
      </form>}
    </BottomSheet>
  </div>
}
