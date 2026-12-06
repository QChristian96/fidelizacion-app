import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { BottomSheet } from '../../components/BottomSheet'
import { secondaryButtonClassName } from '../../components/ui'
import { Icon } from '../../components/Icon'
import { getMyStampCard } from '../../integrations/supabase/rpc'
import type { StampCard } from '../../integrations/supabase/rpc'

export function StampCardProgress({ businessId, enrollmentId, goal }: { businessId: string; enrollmentId: string; goal: number }) {
  const [data,setData]=useState<StampCard|null>(null)
  const [qr,setQr]=useState('')
  const [show,setShow]=useState(false)
  const [error,setError]=useState('')
  const [revision,setRevision]=useState(0)
  useEffect(()=>{
    let active=true
    getMyStampCard(businessId).then(async value=>{
      if(value.enrollment_id!==enrollmentId) throw new Error('Tarjeta no válida')
      const image=await QRCode.toDataURL('fideliza:customer:'+value.qr_token,{width:320,margin:4,errorCorrectionLevel:'M'})
      if(active){setData(value);setQr(image);setError('')}
    }).catch(()=>{if(active)setError('No pudimos actualizar tus sellos.')})
    return ()=>{active=false}
  },[businessId,enrollmentId,revision])
  useEffect(()=>{
    const refresh=()=>{if(document.visibilityState==='visible')setRevision(n=>n+1)}
    document.addEventListener('visibilitychange',refresh)
    return ()=>document.removeEventListener('visibilitychange',refresh)
  },[])
  return <div className="space-y-3 rounded-xl bg-white/10 p-3">
    {error && <p role="alert" className="text-sm text-amber-100">{error}</p>}
    {data ? <>
      <div className="flex items-center justify-between"><p className="text-2xl font-bold">{data.balance}<span className="text-sm font-medium text-emerald-100"> / {goal} sellos</span></p><button className="grid size-11 place-items-center rounded-lg bg-white/10" aria-label="Actualizar sellos" onClick={()=>setRevision(n=>n+1)}><Icon name="refresh"/></button></div>
      {goal<=20 ? <div className="grid grid-cols-5 gap-2" aria-label={data.balance+' sellos de '+goal}>{Array.from({length:goal},(_,i)=><div key={i} className={'grid aspect-square place-items-center rounded-full border '+(i<data.balance?'border-emerald-200 bg-emerald-200 text-emerald-950':'border-white/30 bg-white/5 text-emerald-100')} aria-hidden="true">{i<data.balance?<Icon name="check"/>:<span className="text-xs">{i+1}</span>}</div>)}</div> : <div className="h-2 overflow-hidden rounded-full bg-white/20"><div className="h-full bg-emerald-200" style={{width:Math.min(100,data.balance/goal*100)+'%'}}/></div>}
      <p className="text-center text-sm font-semibold">{data.balance>=goal?'¡Meta alcanzada!':'Te faltan '+(goal-data.balance)+' sellos para tu premio'}</p>
      {data.balance>goal && <p className="text-center text-xs text-emerald-100">Conservas {data.balance-goal} sellos adicionales.</p>}
      <button className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-white px-3 py-2 font-bold text-emerald-900" onClick={()=>setShow(true)}><Icon name="qr"/>Mostrar mi código</button>
      <BottomSheet open={show} title="Tu código personal" onClose={()=>setShow(false)}><div className="space-y-3 text-center"><p className="text-sm text-fidelia-muted">Muéstralo en caja para recibir tus sellos.</p><img src={qr} alt="QR de identificación de tu tarjeta" className="mx-auto aspect-square w-full max-w-[200px]"/><p className="text-xs text-fidelia-muted">Código manual</p><p className="text-2xl font-bold tracking-[.2em]">{data.manual_code}</p><button type="button" className={secondaryButtonClassName+' w-full'} onClick={()=>setShow(false)}>Listo</button></div></BottomSheet>
    </> : <p className="text-sm">{error?'No disponible':'Cargando tus sellos…'}</p>}
    {error && <button className="min-h-11 w-full rounded-lg bg-white/10 text-sm font-semibold" onClick={()=>setRevision(n=>n+1)}>Actualizar</button>}
  </div>
}
