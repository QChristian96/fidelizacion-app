import { useCallback, useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import { getEmployeeClient } from '../../integrations/supabase/client'
import { RpcError } from '../../integrations/supabase/rpc'
import type { StampCustomer, StampRequest } from '../../integrations/supabase/rpc'
import { StampCheckout } from '../business/StampCheckout'
import { BottomSheet } from '../../components/BottomSheet'
import { Alert, LoadingMessage, inputClassName, secondaryButtonClassName } from '../../components/ui'
import { Icon } from '../../components/Icon'

type Checkout = { user_id: string; reward: {name:string;cost:number} | null; join_code: {qr_token:string;manual_code:string|null} | null }
type Invitation = {url:string;manual:string|null;qr:string}
export function EmployeeOperations({businessId,operationToken,onUnauthorized}:{businessId:string;operationToken:string;onUnauthorized:()=>void}) {
  const [setup,setSetup]=useState<Checkout|null>(null)
  const [error,setError]=useState('')
  const [revision,setRevision]=useState(0)
  const [inviteOpen,setInviteOpen]=useState(false)
  const [invitation,setInvitation]=useState<Invitation|null>(null)
  const [inviteError,setInviteError]=useState('')
  const [copyStatus,setCopyStatus]=useState('')
  const [sharing,setSharing]=useState(false)
  const requestVersion=useRef(0)
  const handleError=useCallback((err:{message:string;code:string})=>{
    if(err.code==='42501') onUnauthorized()
    throw new RpcError(err.message,err.code)
  },[onUnauthorized])
  useEffect(()=>{
    let live=true
    async function loadCheckout(){
      try {
        const {data,error}=await getEmployeeClient().rpc('employee_get_checkout',{target_business_id:businessId,operation_token:operationToken})
        if(!live)return
        if(error){if(error.code==='42501')onUnauthorized();else setError('No pudimos consultar la tarjeta del negocio.');return}
        setSetup(data as Checkout)
      } catch {if(live)setError('No pudimos consultar la tarjeta del negocio.')}
    }
    void loadCheckout()
    return ()=>{live=false}
  },[businessId,operationToken,revision,onUnauthorized])
  const identify=useCallback(async(id:string,code:string):Promise<StampCustomer>=>{
    const {data,error}=await getEmployeeClient().rpc('employee_identify_stamp_customer',{target_business_id:id,customer_code:code,operation_token:operationToken})
    if(error)handleError(error)
    return data as StampCustomer
  },[operationToken,handleError])
  const award=useCallback(async(id:string,request:StampRequest)=>{
    const {data,error}=await getEmployeeClient().rpc('employee_award_stamp',{target_business_id:id,target_enrollment_id:request.enrollmentId,operation_kind:request.kind,consumption_amount:request.amount,request_key:request.requestKey,operation_token:operationToken})
    if(error)handleError(error)
    return data as {operation_id:string;balance:number;idempotent_replay:boolean}
  },[operationToken,handleError])
  async function openInvitation(){
    const version=++requestVersion.current
    setInviteOpen(true);setInvitation(null);setInviteError('');setCopyStatus('')
    try{
      const {data,error}=await getEmployeeClient().rpc('employee_get_checkout',{target_business_id:businessId,operation_token:operationToken})
      if(version!==requestVersion.current)return
      if(error)handleError(error)
      const current=data as Checkout
      const code=current.join_code
      if(!code){setInviteError('El propietario debe generar la invitación del negocio.');return}
      const url=window.location.origin+'/unirse/'+businessId+'?qr='+encodeURIComponent(code.qr_token)
      const qr=await QRCode.toDataURL(url,{margin:4,width:480,errorCorrectionLevel:'M'})
      if(version===requestVersion.current)setInvitation({url,manual:code.manual_code,qr})
    }catch{if(version===requestVersion.current)setInviteError('No pudimos consultar la invitación. Reintenta.')}
  }
  function closeInvitation(){requestVersion.current++;setInviteOpen(false);setInvitation(null);setCopyStatus('');setInviteError('')}
  async function shareInvitation(){
    if(!invitation||sharing)return
    setSharing(true)
    try{
      // Revalidate before sharing, never rotate or regenerate the owner invitation.
      const {data,error}=await getEmployeeClient().rpc('employee_get_checkout',{target_business_id:businessId,operation_token:operationToken})
      if(error)handleError(error)
      const current=(data as Checkout).join_code
      if(!current || invitation.url!==window.location.origin+'/unirse/'+businessId+'?qr='+encodeURIComponent(current.qr_token)){setInvitation(null);setInviteError('La invitación cambió. Vuelve a abrirla.');return}
      if(navigator.share){try{await navigator.share({title:'Tu tarjeta digital FIDELIA',url:invitation.url});return}catch(e){if(e instanceof DOMException&&e.name==='AbortError')return}}
      await navigator.clipboard.writeText(invitation.url)
      setCopyStatus('Enlace copiado')
    }catch{setInviteError('No pudimos compartir. Vuelve a consultar la invitación.')}
    finally{setSharing(false)}
  }
  return <div className="space-y-3">
    {error?<><Alert tone="error">{error}</Alert><button className={secondaryButtonClassName+' w-full'} onClick={()=>{setError('');setRevision(n=>n+1)}}>Reintentar</button></>:!setup?<LoadingMessage/>:<>
      {!setup.reward&&<Alert tone="info">La tarjeta aún no está disponible. Consulta con el propietario.</Alert>}
      <StampCheckout key={setup.user_id+businessId} businessId={businessId} userId={setup.user_id} rewardName={setup.reward?.name??''} goal={setup.reward?.cost??1} eligible={!!setup.reward} disabled={!setup.reward} identifyCustomer={identify} awardCustomerStamp={award} visible={!inviteOpen}/>
      <button type="button" className={secondaryButtonClassName+' w-full gap-2'} onClick={()=>void openInvitation()} disabled={!setup.reward}><Icon name="qr"/>Invitar cliente</button>
    </>}
    <BottomSheet open={inviteOpen} title="Invitar cliente" onClose={closeInvitation}>
      {inviteError?<Alert tone="warning">{inviteError}</Alert>:!invitation?<LoadingMessage/>:<div className="space-y-3 text-center">
        <p className="text-sm text-fidelia-muted">Tu cliente escanea con su celular y obtiene su tarjeta gratis.</p>
        <img src={invitation.qr} alt="QR para obtener la tarjeta del negocio" className="mx-auto aspect-square w-full max-w-56"/>
        {invitation.manual&&<div><p className="text-xs text-fidelia-muted">Código alternativo (con enlace del negocio)</p><p className="text-2xl font-bold tracking-widest">{invitation.manual.slice(0,3)} {invitation.manual.slice(3)}</p></div>}
        <input readOnly aria-label="Enlace de afiliación" value={invitation.url} className={inputClassName} onFocus={e=>e.target.select()}/>
        <button type="button" className={secondaryButtonClassName+' w-full'} disabled={sharing} onClick={()=>void shareInvitation()}>{copyStatus||'Compartir invitación'}</button>
      </div>}
    </BottomSheet>
  </div>
}
