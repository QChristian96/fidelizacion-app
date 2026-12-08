import { useCallback, useRef, useState } from 'react'
import { Icon } from '../../components/Icon'
import { Alert, FormField, inputClassName, primaryButtonClassName, secondaryButtonClassName } from '../../components/ui'
import { awardStamp, identifyStampCustomer, isDefinitiveInputError } from '../../integrations/supabase/rpc'
import type { StampCustomer, StampRequest } from '../../integrations/supabase/rpc'
import { CustomerQrScanner } from './CustomerQrScanner'

type Customer = Extract<StampCustomer, {ok: true}>
function readPending(key: string): StampRequest | null {
  const raw = localStorage.getItem(key)
  if (!raw) return null
  const value = JSON.parse(raw) as StampRequest
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
  if (!uuid.test(value.enrollmentId) || !uuid.test(value.requestKey) || !['PURCHASE','VISIT'].includes(value.kind) || (value.kind === 'VISIT' ? value.amount !== null : typeof value.amount !== 'number' || !Number.isFinite(value.amount) || value.amount <= 0)) throw new Error('Solicitud pendiente inválida')
  return value
}

export function StampCheckout({ businessId, userId, rewardName, goal, eligible, disabled, visible = true, identifyCustomer = identifyStampCustomer, awardCustomerStamp = awardStamp }: { businessId: string; userId: string; rewardName: string; goal: number; eligible: boolean; disabled: boolean; visible?: boolean; identifyCustomer?: typeof identifyStampCustomer; awardCustomerStamp?: typeof awardStamp }) {
  const storageKey = 'fideliza.stamp.'+userId+'.'+businessId
  const [initial] = useState(() => { try { return {pending: readPending(storageKey), error: ''} } catch { return {pending: null, error: 'No podemos leer las solicitudes guardadas. Revisa el almacenamiento del navegador.'} } })
  const [pending, setPending] = useState<StampRequest | null>(initial.pending)
  const [open, setOpen] = useState(!!initial.pending)
  const [camera, setCamera] = useState(false)
  const [wasVisible, setWasVisible] = useState(visible)
  if (wasVisible !== visible) {
    setWasVisible(visible)
    if (!visible) setCamera(false)
  }
  const [customer, setCustomer] = useState<Customer | null>(null)
  const [code, setCode] = useState('')
  const [amount, setAmount] = useState('')
  const [visit, setVisit] = useState(false)
  const [result, setResult] = useState<{balance: number; idempotent_replay: boolean} | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(initial.error)
  const mutex = useRef(false)
  const identify = useCallback(async (value: string) => {
    if (mutex.current || disabled || !eligible) return
    mutex.current = true
    setBusy(true); setCamera(false); setError('')
    try {
      const data = await identifyCustomer(businessId,value)
      if (!data.ok) { setError(data.error); return }
      setCustomer(data); setAmount(''); setVisit(false)
    } catch { setError('No pudimos identificar la tarjeta. Reintenta.') }
    finally { mutex.current = false; setBusy(false) }
  }, [businessId, identifyCustomer, disabled, eligible])
  const onRead = useCallback((value: string) => { void identify(value) }, [identify])
  function next() { setCustomer(null); setResult(null); setCode(''); setAmount(''); setVisit(false); setError(''); setCamera(true) }
  async function submit() {
    if (mutex.current || initial.error || disabled) return
    mutex.current = true; setBusy(true); setError('')
    let request: StampRequest | null = pending
    let fresh = false
    try {
      const stored = readPending(storageKey)
      if (stored && (!request || stored.requestKey !== request.requestKey)) { setPending(stored); setError('Hay una compra pendiente. Confirma esa operación primero.'); return }
      if (!request) {
        if (!customer || !eligible) return
        request = {enrollmentId: customer.enrollment_id, kind: visit ? 'VISIT' : 'PURCHASE', amount: visit ? null : Number(amount), requestKey: crypto.randomUUID()}
        localStorage.setItem(storageKey, JSON.stringify(request))
        setPending(request); fresh = true
      }
      const data = await awardCustomerStamp(businessId,request)
      if (readPending(storageKey)?.requestKey === request.requestKey) localStorage.removeItem(storageKey)
      setPending(null); setResult(data); setCustomer(null)
    } catch (e) {
      if (fresh && request && isDefinitiveInputError(e)) {
        try { if (readPending(storageKey)?.requestKey === request.requestKey) localStorage.removeItem(storageKey); setPending(null) } catch { setError('Revisa la solicitud guardada.'); return }
        setError(e instanceof Error ? e.message : 'Compra inválida.')
      } else setError('No pudimos confirmar la compra. Reintenta la misma operación para evitar duplicados.')
    } finally { mutex.current = false; setBusy(false) }
  }
  if (!eligible && !pending && !initial.error) return null
  const valid = customer && (visit ? customer.allow_visit_without_purchase : /^\d{1,10}(\.\d{1,2})?$/.test(amount) && Number(amount)>0 && Number(amount)<10000000000 && Number(amount)>=(customer.minimum_purchase_amount ?? 0))
  return <section className="space-y-3">
    {!open && !initial.error ? <><div className="relative grid gap-3 overflow-hidden rounded-[24px] bg-linear-to-br from-[#086653] to-fidelia-dark p-5 text-white"><div className="flex items-center justify-between text-xs font-semibold text-fidelia-mint"><span>OPERACIÓN DIARIA</span><Icon name="qr"/></div><h2 className="text-[27px] font-bold leading-tight tracking-tight">Atender cliente</h2><p className="text-sm text-fidelia-mint">Registra una compra en segundos.</p><button className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-[14px] bg-fidelia-gold px-4 font-bold text-[#362a0d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-50" disabled={disabled || !eligible} onClick={()=>{setOpen(true);next()}}><Icon name="qr"/>Escanear tarjeta</button></div><button className={secondaryButtonClassName+' w-full gap-2'} disabled={disabled || !eligible} onClick={()=>{setOpen(true);next();setCamera(false)}}><Icon name="qr"/>Ingresar código manual</button></> : <div className="space-y-3 rounded-[20px] border border-fidelia-line bg-white p-4">
    <div className="flex items-center justify-between gap-2"><div><h2 className="font-bold text-slate-900">Atender cliente</h2><p className="text-xs text-slate-500">Registra una compra y premia su visita.</p></div>{open && <button className="grid size-11 place-items-center rounded-lg text-slate-600" aria-label="Cerrar atención" disabled={busy || !!pending} onClick={()=>{setOpen(false);setCamera(false);setCustomer(null);setResult(null);setError('')}}><Icon name="close"/></button>}</div>
    {initial.error && <Alert tone="error">{initial.error}</Alert>}
    {open && <>
      {error && <Alert tone="warning">{error}</Alert>}
      {pending ? <div className="space-y-3"><Alert tone="warning">Compra pendiente de confirmar. {pending.kind==='VISIT'?'Visita sin consumo':'S/ '+pending.amount?.toFixed(2)}. No registres otra compra por la misma atención.</Alert><button disabled={busy || disabled} className={primaryButtonClassName+' w-full'} onClick={()=>void submit()}>Reintentar misma compra</button></div>
      : result ? <div className="space-y-3 text-center" role="status"><span className="mx-auto grid size-16 place-items-center rounded-full bg-emerald-100 text-emerald-700"><Icon name="check" className="size-9"/></span><p className="text-xl font-bold text-emerald-800">{result.idempotent_replay?'Compra confirmada':'¡Sello agregado!'}</p><p className="text-2xl font-bold">{result.balance} sellos</p><p className="text-xs text-slate-500">{result.idempotent_replay?'Saldo al confirmar esa compra.':'El cliente está más cerca de su premio.'}</p><button className={primaryButtonClassName+' w-full'} disabled={!eligible || disabled} onClick={next}>Atender siguiente cliente</button></div>
      : customer ? <div className="space-y-3"><div className="rounded-xl bg-emerald-50 p-4"><p className="flex items-center gap-1 text-sm font-semibold text-emerald-800"><Icon name="check"/>Cliente identificado</p><p className="mt-2 font-bold">{rewardName}</p><p className="text-2xl font-bold text-emerald-800">{customer.balance} de {goal} sellos</p><div className="mt-2 h-2 overflow-hidden rounded-full bg-emerald-200"><div className="h-full rounded-full bg-emerald-700" style={{width:Math.min(100,customer.balance/goal*100)+'%'}}/></div></div>
        {customer.allow_visit_without_purchase && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={visit} onChange={e=>setVisit(e.target.checked)} disabled={busy}/>Visita sin consumo</label>}
        {!visit && <FormField label="Importe de compra (S/)" hint={customer.minimum_purchase_amount?'Compra mínima: S/ '+Number(customer.minimum_purchase_amount).toFixed(2):'Ingresa el importe real de la compra.'}><input className={inputClassName+' text-xl font-bold'} inputMode="decimal" value={amount} disabled={busy} onChange={e=>setAmount(e.target.value.replace(',','.'))}/></FormField>}
        <button disabled={busy || disabled || !eligible || !valid} className={primaryButtonClassName+' w-full gap-2'} onClick={()=>void submit()}><Icon name="plus"/>Agregar sello</button><button disabled={busy} className={secondaryButtonClassName+' w-full'} onClick={next}>Cambiar cliente</button></div>
      : camera && visible ? <CustomerQrScanner onRead={onRead} onClose={()=>setCamera(false)}/>
      : <div className="space-y-3"><FormField label="Código de la tarjeta"><input className={inputClassName+' text-center text-xl tracking-widest'} inputMode="numeric" maxLength={6} value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,''))}/></FormField><button disabled={busy || disabled || !eligible || code.length!==6} className={primaryButtonClassName+' w-full'} onClick={()=>void identify(code)}>Identificar cliente</button><button disabled={busy || disabled || !eligible} className={secondaryButtonClassName+' w-full gap-2'} onClick={()=>setCamera(true)}><Icon name="qr"/>Abrir cámara</button></div>}
    </>}
    </div>}
  </section>
}
