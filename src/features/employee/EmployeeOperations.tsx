import { useCallback, useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import { getEmployeeClient } from '../../integrations/supabase/client'
import { RpcError, redemptionArgs, redemptionRecoveryArgs } from '../../integrations/supabase/rpc'
import type { StampCustomer, StampRequest, RedemptionPreview, RedemptionRequest, RedemptionResult, PendingRedemption, RedemptionRecovery } from '../../integrations/supabase/rpc'
import { RedemptionCheckout } from '../business/RedemptionCheckout'
import { StampCheckout } from '../business/StampCheckout'
import { ConfirmDialog } from '../../components/ConfirmDialog'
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
  const [redemptionOpen,setRedemptionOpen]=useState(false)
  const [deliveryOpen,setDeliveryOpen]=useState(false)
  const [deliveries,setDeliveries]=useState<PendingRedemption[]|null>(null)
  const [deliveryError,setDeliveryError]=useState('')
  const [deliveryBusy,setDeliveryBusy]=useState(false)
  const [deliveryTarget,setDeliveryTarget]=useState<PendingRedemption|null>(null)
  const deliveryMutex=useRef(false)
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
  const inspectRedemption=useCallback(async(id:string,code:string):Promise<RedemptionPreview>=>{
    const {data,error}=await getEmployeeClient().rpc('employee_inspect_reward_redemption',{target_business_id:id,redemption_code:code,operation_token:operationToken})
    if(error)handleError(error)
    return data as RedemptionPreview
  },[operationToken,handleError])
  const confirmRedemption=useCallback(async(id:string,request:RedemptionRequest):Promise<RedemptionResult>=>{
    const {data,error}=await getEmployeeClient().rpc('employee_confirm_reward_redemption',{...redemptionArgs(id,request),operation_token:operationToken})
    if(error)handleError(error)
    return data as RedemptionResult
  },[operationToken,handleError])
  const recoverRedemption=useCallback(async(id:string,request:RedemptionRecovery):Promise<Extract<RedemptionResult,{ok:true}>|null>=>{
    const {data,error}=await getEmployeeClient().rpc('employee_recover_reward_redemption',{...redemptionRecoveryArgs(id,request),operation_token:operationToken})
    if(error)handleError(error)
    return data as Extract<RedemptionResult,{ok:true}>|null
  },[operationToken,handleError])
  async function loadDeliveries(){
    setDeliveryError('')
    setDeliveries(null)
    try{
      const {data,error}=await getEmployeeClient().rpc('employee_list_pending_redemptions',{target_business_id:businessId,operation_token:operationToken})
      if(error)handleError(error)
      setDeliveries(data as PendingRedemption[])
    }catch{setDeliveryError('No pudimos consultar las entregas. Reintenta.')}
  }
  async function deliver(id:string){
    if(deliveryMutex.current)return
    deliveryMutex.current=true;setDeliveryBusy(true);setDeliveryError('')
    try{
      const {error}=await getEmployeeClient().rpc('employee_deliver_reward_redemption',{target_business_id:businessId,target_redemption_id:id,operation_token:operationToken})
      if(error)handleError(error)
      setDeliveryTarget(null)
      await loadDeliveries()
    }catch{setDeliveryError('No pudimos confirmar la entrega. Reintenta la misma operación.')}
    finally{deliveryMutex.current=false;setDeliveryBusy(false)}
  }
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
      <StampCheckout key={setup.user_id+businessId} businessId={businessId} userId={setup.user_id} rewardName={setup.reward?.name??''} goal={setup.reward?.cost??1} eligible={!!setup.reward} disabled={!setup.reward||redemptionOpen||deliveryOpen} identifyCustomer={identify} awardCustomerStamp={award} visible={!inviteOpen&&!redemptionOpen&&!deliveryOpen}/>
      <button type="button" className={secondaryButtonClassName+' w-full gap-2'} disabled={!setup.reward||inviteOpen||deliveryOpen||redemptionOpen} onClick={()=>setRedemptionOpen(true)}><Icon name="gift"/>Canjear premio</button>
      <button type="button" className={secondaryButtonClassName+' w-full'} disabled={inviteOpen||redemptionOpen||deliveryOpen} onClick={()=>{setDeliveryOpen(true);void loadDeliveries()}}>Entregas pendientes</button>
      <button type="button" className={secondaryButtonClassName+' w-full gap-2'} onClick={()=>void openInvitation()} disabled={!setup.reward}><Icon name="qr"/>Invitar cliente</button>
    </>}
    {setup && <RedemptionCheckout userId={setup.user_id} businessId={businessId} enabled={!!setup?.reward} open={redemptionOpen} onClose={()=>setRedemptionOpen(false)} onConfirmed={()=>setRevision(n=>n+1)} inspect={inspectRedemption} confirm={confirmRedemption} recover={recoverRedemption}/>}
    <BottomSheet open={deliveryOpen} title="Entregas pendientes" onClose={()=>{if(!deliveryMutex.current)setDeliveryOpen(false)}} dismissOnBackdrop={!deliveryBusy}>
      <div className="space-y-3">
        {deliveryError&&<Alert tone="warning">{deliveryError}</Alert>}
        <button type="button" className={secondaryButtonClassName+' w-full'} disabled={deliveryBusy} onClick={()=>void loadDeliveries()}>Actualizar</button>
        {!deliveries&&!deliveryError?<LoadingMessage/>:deliveries?.length===0?<p className="text-sm text-fidelia-muted">No hay premios pendientes.</p>:deliveries?.map(item=><article key={item.redemption_id} className="space-y-2 rounded-xl border border-fidelia-line p-3"><h3 className="font-bold break-words">{item.reward_name}</h3><p className="text-sm text-fidelia-muted">Referencia: {item.receipt}</p><button type="button" className={secondaryButtonClassName+' w-full'} disabled={deliveryBusy} onClick={()=>setDeliveryTarget(item)}>Confirmar entrega</button></article>)}
      </div>
    </BottomSheet>
    <ConfirmDialog open={!!deliveryTarget} title="Confirmar entrega" confirmLabel="Confirmar entrega" busy={deliveryBusy} onCancel={()=>{if(!deliveryMutex.current)setDeliveryTarget(null)}} onConfirm={()=>{if(deliveryTarget)void deliver(deliveryTarget.redemption_id)}}>
      <p>¿Confirmas que entregaste {deliveryTarget?.reward_name}?</p>
      {deliveryError&&<Alert tone="warning">{deliveryError}</Alert>}
    </ConfirmDialog>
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
