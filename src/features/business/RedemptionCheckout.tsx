import { useCallback, useRef, useState } from 'react'
import { BottomSheet } from '../../components/BottomSheet'
import { Alert, FormField, inputClassName, primaryButtonClassName, secondaryButtonClassName } from '../../components/ui'
import { CustomerQrScanner } from './CustomerQrScanner'
import { confirmRedemption, inspectRedemption, recoverRedemption } from '../../integrations/supabase/rpc'
import type { RedemptionPreview, RedemptionRequest, RedemptionResult, RedemptionRecovery } from '../../integrations/supabase/rpc'

type Preview = Extract<RedemptionPreview, {ok:true}>
type Result = Extract<RedemptionResult, {ok:true}>
type Props = {
  businessId: string
  userId: string
  recover?: typeof recoverRedemption
  enabled: boolean
  open: boolean
  onClose: () => void
  onConfirmed: () => void
  inspect?: typeof inspectRedemption
  confirm?: typeof confirmRedemption
}
const parse = (value: string) => value.match(/^fideliza:redemption:([0-9a-f]{64})$/i)?.[1].toLowerCase() ?? null
export function RedemptionCheckout({businessId, userId, enabled, open, onClose, onConfirmed, inspect = inspectRedemption, confirm = confirmRedemption, recover = recoverRedemption}: Props) {
  const storageKey='fideliza.ev03.checkout.'+userId+'.'+businessId
  const [stored,setStored]=useState<RedemptionRecovery|null>(null)
  const [storageError,setStorageError]=useState('')
  function readRecovery():RedemptionRecovery|null {
    const raw=localStorage.getItem(storageKey)
    if(!raw)return null
    const v=JSON.parse(raw) as RedemptionRecovery
    const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    if(!v||!uuid.test(v.key)||!uuid.test(v.authorizationId))throw new Error('Registro de recuperación inválido.')
    return v
  }
  const [wasOpen,setWasOpen]=useState(false)
  if(open!==wasOpen){
    setWasOpen(open)
    if(open){
      try{setStored(readRecovery());setStorageError('')}
      catch{setStorageError('No pudimos leer el registro de recuperación. No realices otro canje.')}
    }
  }
  const [camera,setCamera] = useState(false)
  const [code,setCode] = useState('')
  const [preview,setPreview] = useState<Preview|null>(null)
  const [pending,setPending] = useState<RedemptionRequest|null>(null)
  const [result,setResult] = useState<Result|null>(null)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const mutex = useRef(false)
  const identify = useCallback(async (value:string) => {
    if(mutex.current || !enabled || pending || stored || storageError) return
    mutex.current=true; setBusy(true); setCamera(false); setError('')
    try {
      const response=await inspect(businessId,value)
      if(!response.ok){setError(response.error);return}
      setCode(value);setPreview(response)
    }catch{setError('No pudimos consultar el canje. Reintenta.')}
    finally{mutex.current=false;setBusy(false)}
  },[businessId,enabled,inspect,pending,stored,storageError])
  const onRead=useCallback((value:string)=>{void identify(value)},[identify])
  function reset(){
    setCamera(false);setCode('');setPreview(null);setResult(null);setError('')
  }
  function close(){
    if(mutex.current)return
    if(pending){setPending(null);setStored(null)}
    reset();onClose()
  }
  async function reconcile(){
    if(mutex.current||!enabled)return
    mutex.current=true;setBusy(true);setError('')
    try{
      const saved=readRecovery()
      if(!saved){setError('No existe un registro local para recuperar.');return}
      setStored(saved)
      const response=await recover(businessId,saved)
      if(!response){setError('Todavía no encontramos una confirmación. No entregues el premio ni inicies otro canje hasta aclarar el resultado.');return}
      if(readRecovery()?.key===saved.key)localStorage.removeItem(storageKey)
      setStored(null);setPending(null);setPreview(null);setCode('');setResult(response);onConfirmed()
    }catch{setError('No pudimos consultar el resultado. Reintenta la recuperación.')}
    finally{mutex.current=false;setBusy(false)}
  }
  async function submit(deliverNow:boolean){
    if(mutex.current||!enabled||(!pending&&!preview))return
    mutex.current=true;setBusy(true);setError('')
    const request=pending??{code,authorizationId:preview!.authorization_id,key:crypto.randomUUID(),deliverNow}
    try{
      const saved=readRecovery()
      if(saved && saved.key!==request.key){setStored(saved);setError('Recupera primero el canje anterior.');return}
      const record={key:request.key,authorizationId:request.authorizationId}
      if(!saved)localStorage.setItem(storageKey,JSON.stringify(record))
      setStored(record);setPending(request)
      const response=await confirm(businessId,request)
      if(readRecovery()?.key===request.key)localStorage.removeItem(storageKey)
      setStored(null)
      if(!response.ok){setPending(null);setPreview(null);setCode('');setError(response.error);return}
      setResult(response);setPending(null);setPreview(null);setCode('');onConfirmed()
    }catch{setError('No pudimos confirmar el resultado. Reintenta la misma solicitud antes de entregar el premio.')}
    finally{mutex.current=false;setBusy(false)}
  }
  return <BottomSheet open={open} title="Canjear premio" onClose={close} dismissOnBackdrop={!busy}>
    <div className="space-y-3">
      {error&&<Alert tone="warning">{error}</Alert>}
      {storageError?<Alert tone="error">{storageError}</Alert>:pending?<><Alert tone="warning">Canje pendiente de confirmar. No entregues el premio hasta conocer el resultado.</Alert><button type="button" className={primaryButtonClassName+' w-full'} disabled={busy||!enabled} onClick={()=>void submit(pending.deliverNow)}>Reintentar mismo canje</button><button type="button" className={secondaryButtonClassName+' w-full'} disabled={busy||!enabled} onClick={()=>void reconcile()}>Consultar resultado</button></>
      :stored?<><Alert tone="warning">Existe un canje sin resultado confirmado. No entregues otro premio hasta aclararlo.</Alert><button type="button" className={primaryButtonClassName+' w-full'} disabled={busy||!enabled} onClick={()=>void reconcile()}>Recuperar resultado</button></>
      :result?<div className="space-y-3 text-center" role="status"><h3 className="text-xl font-bold">{result.status==='DELIVERED'?'Premio entregado':result.status==='REVERSED'?'Canje corregido':'Canje confirmado'}</h3><p>{result.status==='CONFIRMED'?'El premio queda pendiente de entrega.':result.status==='REVERSED'?'No entregues el premio.':'No se requiere otra confirmación.'}</p><p className="font-bold">{result.balance} sellos al confirmar</p><button type="button" className={primaryButtonClassName+' w-full'} onClick={close}>Listo</button></div>
      :preview?<><h3 className="text-xl font-bold break-words">{preview.reward_name}</h3><p>Canje: {preview.cost} sellos</p><p>Saldo restante: {preview.remaining_balance} sellos</p><button type="button" className={primaryButtonClassName+' w-full'} disabled={busy||!enabled} onClick={()=>void submit(true)}>Confirmar y entregar</button><button type="button" className={secondaryButtonClassName+' w-full'} disabled={busy||!enabled} onClick={()=>void submit(false)}>Confirmar para entregar después</button><button type="button" className={secondaryButtonClassName+' w-full'} disabled={busy} onClick={reset}>Cambiar código</button></>
      :camera&&open?<CustomerQrScanner parse={parse} onRead={onRead} onClose={()=>setCamera(false)}/>
      :<><p className="text-sm text-fidelia-muted">Solicita al cliente su código temporal de canje.</p><button type="button" className={primaryButtonClassName+' w-full'} disabled={busy||!enabled} onClick={()=>setCamera(true)}>Escanear QR de canje</button><FormField label="Código manual de canje"><input className={inputClassName} autoComplete="off" autoCapitalize="characters" maxLength={12} value={code} disabled={busy} onChange={e=>setCode(e.target.value.replace(/[^0-9a-f]/gi,'').toUpperCase())}/></FormField><button type="button" className={secondaryButtonClassName+' w-full'} disabled={busy||!enabled||code.length!==12} onClick={()=>void identify(code.toLowerCase())}>Consultar premio</button></>}
    </div>
  </BottomSheet>
}
