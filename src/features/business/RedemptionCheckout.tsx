import { useCallback, useRef, useState } from 'react'
import { BottomSheet } from '../../components/BottomSheet'
import { Alert, FormField, inputClassName, primaryButtonClassName, secondaryButtonClassName } from '../../components/ui'
import { CustomerQrScanner } from './CustomerQrScanner'
import { confirmRedemption, inspectRedemption } from '../../integrations/supabase/rpc'
import type { RedemptionPreview, RedemptionRequest, RedemptionResult } from '../../integrations/supabase/rpc'

type Preview = Extract<RedemptionPreview, {ok:true}>
type Result = Extract<RedemptionResult, {ok:true}>
type Props = {
  businessId: string
  enabled: boolean
  open: boolean
  onClose: () => void
  onConfirmed: () => void
  inspect?: typeof inspectRedemption
  confirm?: typeof confirmRedemption
}
const parse = (value: string) => value.match(/^fideliza:redemption:([0-9a-f]{64})$/i)?.[1].toLowerCase() ?? null
export function RedemptionCheckout({businessId, enabled, open, onClose, onConfirmed, inspect = inspectRedemption, confirm = confirmRedemption}: Props) {
  const [camera,setCamera] = useState(false)
  const [code,setCode] = useState('')
  const [preview,setPreview] = useState<Preview|null>(null)
  const [pending,setPending] = useState<RedemptionRequest|null>(null)
  const [result,setResult] = useState<Result|null>(null)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const mutex = useRef(false)
  const identify = useCallback(async (value:string) => {
    if(mutex.current || !enabled || pending) return
    mutex.current=true; setBusy(true); setCamera(false); setError('')
    try {
      const response=await inspect(businessId,value)
      if(!response.ok){setError(response.error);return}
      setCode(value);setPreview(response)
    }catch{setError('No pudimos consultar el canje. Reintenta.')}
    finally{mutex.current=false;setBusy(false)}
  },[businessId,enabled,inspect,pending])
  const onRead=useCallback((value:string)=>{void identify(value)},[identify])
  function reset(){
    setCamera(false);setCode('');setPreview(null);setResult(null);setError('')
  }
  function close(){
    if(mutex.current||pending)return
    reset();onClose()
  }
  async function submit(deliverNow:boolean){
    if(mutex.current||!enabled||(!pending&&!preview))return
    mutex.current=true;setBusy(true);setError('')
    const request=pending??{code,authorizationId:preview!.authorization_id,key:crypto.randomUUID(),deliverNow}
    setPending(request)
    try{
      const response=await confirm(businessId,request)
      if(!response.ok){setPending(null);setPreview(null);setCode('');setError(response.error);return}
      setResult(response);setPending(null);setPreview(null);setCode('');onConfirmed()
    }catch{setError('No pudimos confirmar el resultado. Reintenta la misma solicitud antes de entregar el premio.')}
    finally{mutex.current=false;setBusy(false)}
  }
  return <BottomSheet open={open} title="Canjear premio" onClose={close} dismissOnBackdrop={!busy&&!pending}>
    <div className="space-y-3">
      {error&&<Alert tone="warning">{error}</Alert>}
      {pending?<><Alert tone="warning">Canje pendiente de confirmar. No entregues el premio hasta conocer el resultado.</Alert><button type="button" className={primaryButtonClassName+' w-full'} disabled={busy||!enabled} onClick={()=>void submit(pending.deliverNow)}>Reintentar mismo canje</button></>
      :result?<div className="space-y-3 text-center" role="status"><h3 className="text-xl font-bold">{result.status==='DELIVERED'?'Premio entregado':result.status==='REVERSED'?'Canje corregido':'Canje confirmado'}</h3><p>{result.status==='CONFIRMED'?'El premio queda pendiente de entrega.':result.status==='REVERSED'?'No entregues el premio.':'No se requiere otra confirmación.'}</p><p className="font-bold">{result.balance} sellos al confirmar</p><button type="button" className={primaryButtonClassName+' w-full'} onClick={close}>Listo</button></div>
      :preview?<><h3 className="text-xl font-bold break-words">{preview.reward_name}</h3><p>Canje: {preview.cost} sellos</p><p>Saldo restante: {preview.remaining_balance} sellos</p><button type="button" className={primaryButtonClassName+' w-full'} disabled={busy||!enabled} onClick={()=>void submit(true)}>Confirmar y entregar</button><button type="button" className={secondaryButtonClassName+' w-full'} disabled={busy||!enabled} onClick={()=>void submit(false)}>Confirmar para entregar después</button><button type="button" className={secondaryButtonClassName+' w-full'} disabled={busy} onClick={reset}>Cambiar código</button></>
      :camera&&open?<CustomerQrScanner parse={parse} onRead={onRead} onClose={()=>setCamera(false)}/>
      :<><p className="text-sm text-fidelia-muted">Solicita al cliente su código temporal de canje.</p><button type="button" className={primaryButtonClassName+' w-full'} disabled={busy||!enabled} onClick={()=>setCamera(true)}>Escanear QR de canje</button><FormField label="Código manual de canje"><input className={inputClassName} autoComplete="off" autoCapitalize="characters" maxLength={12} value={code} disabled={busy} onChange={e=>setCode(e.target.value.replace(/[^0-9a-f]/gi,'').toUpperCase())}/></FormField><button type="button" className={secondaryButtonClassName+' w-full'} disabled={busy||!enabled||code.length!==12} onClick={()=>void identify(code.toLowerCase())}>Consultar premio</button></>}
    </div>
  </BottomSheet>
}
