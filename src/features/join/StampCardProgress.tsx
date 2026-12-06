import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { LoyaltyCard } from '../../components/LoyaltyCard'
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
      <div className="flex justify-end"><button type="button" className="grid size-12 place-items-center rounded-lg bg-white/10" aria-label="Actualizar sellos" onClick={()=>setRevision(n=>n+1)}><Icon name="refresh"/></button></div>
      <LoyaltyCard balance={data.balance} goal={goal} />
      <button className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-white px-3 py-2 font-bold text-emerald-900" onClick={()=>setShow(true)}><Icon name="qr"/>Mostrar mi código</button>
      <BottomSheet open={show} title="Tu código personal" onClose={()=>setShow(false)}><div className="space-y-3 text-center"><p className="text-sm text-fidelia-muted">Muéstralo en caja para recibir tus sellos.</p><img src={qr} alt="QR de identificación de tu tarjeta" className="mx-auto aspect-square w-full max-w-[200px]"/><p className="text-xs text-fidelia-muted">Código manual</p><p className="text-2xl font-bold tracking-[.2em]">{data.manual_code}</p><button type="button" className={secondaryButtonClassName+' w-full'} onClick={()=>setShow(false)}>Listo</button></div></BottomSheet>
    </> : <p className="text-sm">{error?'No disponible':'Cargando tus sellos…'}</p>}
    {error && <button className="min-h-11 w-full rounded-lg bg-white/10 text-sm font-semibold" onClick={()=>setRevision(n=>n+1)}>Actualizar</button>}
  </div>
}
