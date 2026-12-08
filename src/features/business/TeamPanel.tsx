import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import QRCode from 'qrcode'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { BottomSheet } from '../../components/BottomSheet'
import { Icon } from '../../components/Icon'
import { Alert, FormField, LoadingMessage, inputClassName, primaryButtonClassName, secondaryButtonClassName } from '../../components/ui'
import { createEmployeeWithInvitation, disableEmployee, listEmployees, getEmployeeInvitation, prepareEmployeeInvitation, isDefinitiveInputError } from '../../integrations/supabase/rpc'
import type { EmployeeSummary, EmployeeInvitation } from '../../integrations/supabase/rpc'

export function TeamPanel({ businessId, eligible }: { businessId: string; eligible: boolean }) {
  const [rows, setRows] = useState<EmployeeSummary[] | null>(null)
  const [error, setError] = useState('')
  const [notice,setNotice]=useState('')
  const [sheetError, setSheetError] = useState('')
  const [revision, setRevision] = useState(0)
  const [page, setPage] = useState(0)
  const [sheet, setSheet] = useState<'add' | EmployeeSummary | null>(null)
  const [name, setName] = useState('')
  const [invite, setInvite] = useState<{url:string;expires:string;qr:string|null}|null>(null)
  const [confirmation,setConfirmation]=useState<{employee:EmployeeSummary;action:'disable'|'issue'}|null>(null)
  const [copied, setCopied] = useState(false)
  const invitationAttempt = useRef<{employeeId:string;token:string;reset:boolean}|null>(null)
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  const pending = useRef<{ name: string; key: string } | null>(null)

  useEffect(() => {
    let live = true
    void listEmployees(businessId).then(data => { if (live) { setRows(data); setError('') } }).catch(() => { if (live) setError('No pudimos consultar tu equipo.') })
    return () => { live = false }
  }, [businessId, revision])

  function reload() { setRows(null); setError(''); setRevision(n => n + 1) }
  function close() { if (!busyRef.current) { setSheet(null); setSheetError(''); setInvite(null); setCopied(false) } }
  async function showInvitation(result:EmployeeInvitation) {
    const url=window.location.origin+'/empleado#activar='+result.token
    let qr:string|null=null
    try { qr=await QRCode.toDataURL(url,{margin:4,width:480,errorCorrectionLevel:'M'}) } catch { /* Link remains available. */ }
    setInvite({url,expires:result.expires_at,qr})
  }
  async function viewInvitation(employee:EmployeeSummary) {
    if (busyRef.current) return
    busyRef.current=true;setBusy(true);setSheetError('');setCopied(false);setInvite(null)
    try {
      const result=await getEmployeeInvitation(businessId,employee.id)
      if(result) await showInvitation(result)
      else {setSheet(null);reload();setNotice('La invitación ya no está disponible. Actualiza el equipo.')}
    } catch {setSheetError('No pudimos consultar la invitación. Reintenta.')}
    finally {busyRef.current=false;setBusy(false)}
  }
  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busyRef.current || !eligible || !name.trim()) return
    const clean = name.trim()
    if (pending.current && pending.current.name !== clean) { setSheetError('Primero confirma la solicitud anterior con el mismo nombre.'); return }
    const request = pending.current ?? { name: clean, key: crypto.randomUUID() }
    pending.current = request
    busyRef.current = true; setBusy(true); setSheetError('')
    try {
      const result = await createEmployeeWithInvitation(businessId, request.name, request.key)
      pending.current = null; setName(''); setSheet(result.employee); setPage(0); reload()
      if(result.invitation) await showInvitation(result.invitation)
    } catch (error) {
      if (isDefinitiveInputError(error)) pending.current = null
      setSheetError('No pudimos confirmar el registro. Reintenta con el mismo nombre para evitar duplicados.')
    } finally { busyRef.current = false; setBusy(false) }
  }
  async function deactivate(employee: EmployeeSummary) {
    if (busyRef.current) return
    setConfirmation(null)
    busyRef.current = true; setBusy(true); setSheetError(''); setInvite(null)
    try { await disableEmployee(businessId, employee.id); invitationAttempt.current=null; setSheet(null); reload() }
    catch { setSheet(null); reload(); setNotice('No pudimos confirmar el cambio. Actualiza el equipo antes de continuar.') }
    finally { busyRef.current = false; setBusy(false) }
  }
  async function issue(employee: EmployeeSummary) {
    if (busyRef.current || !eligible) return
    const retry = invitationAttempt.current?.employeeId === employee.id ? invitationAttempt.current : null
    setConfirmation(null)
    const attempt = retry ?? {employeeId:employee.id, token:crypto.randomUUID(),reset:employee.status==='ACTIVE'}
    invitationAttempt.current = attempt
    busyRef.current = true; setBusy(true); setSheetError(''); setInvite(null); setCopied(false)
    try {
      const result = await prepareEmployeeInvitation(businessId, employee.id, attempt.token, attempt.reset)
      invitationAttempt.current = null
      setSheet({...employee,status:'PENDING',invitation_state:'READY'})
      await showInvitation(result)
      reload()
    } catch (error) {
      if (isDefinitiveInputError(error)) invitationAttempt.current = null
      setSheetError('No pudimos confirmar la invitación. Reintenta la misma solicitud o actualiza el equipo.')
    } finally { busyRef.current = false; setBusy(false) }
  }
  async function copyInvitation() {
    if (!invite) return
    try { await navigator.clipboard.writeText(invite.url); setCopied(true) }
    catch { setSheetError('Selecciona y copia el enlace manualmente.') }
  }
  const currentPage = Math.min(page, Math.max(0, Math.ceil((rows?.length ?? 0) / 3) - 1))
  return <div className="space-y-3">
    {notice && <><Alert tone="warning">{notice}</Alert><button type="button" className={secondaryButtonClassName+' w-full'} onClick={()=>{setNotice('');reload()}}>Actualizar equipo</button></>}
    <button type="button" className={primaryButtonClassName+' w-full'} disabled={!eligible || busy || !!notice} onClick={() => { setSheetError(''); setSheet('add') }}>Agregar empleado</button>
    {!eligible && <Alert tone="info">Podrás agregar empleados cuando tu negocio esté activo.</Alert>}
    {error ? <><Alert tone="error">{error}</Alert><button type="button" className={secondaryButtonClassName+' w-full'} onClick={reload}>Reintentar</button></> : rows === null ? <LoadingMessage/> : rows.length === 0 ? <p className="text-sm text-fidelia-muted">Si atiendes solo, no necesitas agregar empleados.</p> : <>
      {rows.slice(currentPage*3,currentPage*3+3).map(employee => <button key={employee.id} type="button" disabled={busy||!!notice} onClick={() => { setSheetError(''); setSheet(employee) }} className="flex min-h-16 w-full items-center gap-3 rounded-xl border border-fidelia-line bg-white p-3 text-left">
        <Icon name="user" className="size-6 shrink-0 text-fidelia-brand"/><span className="min-w-0 flex-1"><span className="block break-words font-bold">{employee.name}</span><span className="block break-words text-xs text-fidelia-muted">{employee.status==='PENDING'?(employee.invitation_state==='EXPIRED'?'Invitación vencida':'Por activar'):employee.status==='DISABLED'?'Desactivado':'Activo'} · {employee.branch_name}</span></span><Icon name="chevron" className="size-4 shrink-0"/>
      </button>)}
      {rows.length>3 && <div className="flex items-center justify-between gap-2"><button type="button" className={secondaryButtonClassName} disabled={currentPage===0} onClick={()=>setPage(currentPage-1)}>Anterior</button><span className="text-xs">{currentPage+1}/{Math.ceil(rows.length/3)}</span><button type="button" className={secondaryButtonClassName} disabled={(currentPage+1)*3>=rows.length} onClick={()=>setPage(currentPage+1)}>Siguiente</button></div>}
    </>}
    <BottomSheet open={sheet!==null} title={sheet==='add'?'Nuevo empleado':sheet?.name??'Mi equipo'} onClose={close} dismissOnBackdrop={!busy}>
      {sheetError && <Alert tone="error">{sheetError}</Alert>}
      {sheet==='add' ? <form className="space-y-3" onSubmit={add}>
        <FormField label="Nombre"><input className={inputClassName} value={name} onChange={e=>setName(e.target.value)} maxLength={60} required disabled={busy}/></FormField>
        <p className="text-sm text-fidelia-muted">Se asignará al local principal y se generará su invitación automáticamente.</p>
        <button type="submit" className={primaryButtonClassName+' w-full'} disabled={busy||!name.trim()}>{busy?'Guardando…':'Agregar'}</button>
      </form> : sheet && <div className="space-y-3">
        <p className="text-sm text-fidelia-muted">{sheet.status==='PENDING'?(sheet.invitation_state==='EXPIRED'?'Invitación vencida':'Por activar'):sheet.status==='DISABLED'?'Desactivado':'Activo'} · {sheet.branch_name}</p>
        {invite ? <div className="space-y-2"><p className="text-sm font-semibold">Invitación individual · Un solo uso</p><p className="text-xs text-fidelia-muted">Vence: {new Date(invite.expires).toLocaleString('es-PE')}</p>{invite.qr&&<img src={invite.qr} alt="QR de activación individual" className="mx-auto aspect-square w-full max-w-44"/>}<input aria-label="Enlace de activación" readOnly value={invite.url} onFocus={e=>e.target.select()} className={inputClassName}/><button type="button" className={primaryButtonClassName+' w-full'} onClick={()=>void copyInvitation()}>{copied?'Copiado':'Copiar invitación'}</button></div> : <button type="button" className={primaryButtonClassName+' w-full'} disabled={busy||!eligible} onClick={()=>sheet.invitation_state==='READY'?void viewInvitation(sheet):setConfirmation({employee:sheet,action:'issue'})}>{busy?'Guardando…':sheet.status==='ACTIVE'?'Restablecer acceso':sheet.status==='DISABLED'?'Reactivar con invitación':sheet.invitation_state==='READY'?'Ver invitación':sheet.invitation_state==='EXPIRED'||sheet.invitation_state==='LEGACY'?'Renovar invitación':'Generar invitación'}</button>}
        {sheet.status!=='DISABLED' && <button type="button" className={secondaryButtonClassName+' w-full'} disabled={busy} onClick={()=>setConfirmation({employee:sheet,action:'disable'})}>Desactivar acceso</button>}
        <button type="button" className={secondaryButtonClassName+' w-full'} disabled={busy} onClick={close}>Cerrar</button>
      </div>}
    </BottomSheet>
    <ConfirmDialog open={confirmation!==null} title={confirmation?.action==='disable'?'Desactivar acceso':confirmation?.employee.status==='ACTIVE'?'Restablecer acceso':'Generar invitación'} confirmLabel={confirmation?.action==='disable'?'Desactivar':'Continuar'} destructive={confirmation?.action==='disable'||confirmation?.employee.status==='ACTIVE'} busy={busy} onCancel={()=>setConfirmation(null)} onConfirm={()=>{if(confirmation){if(confirmation.action==='disable')void deactivate(confirmation.employee);else void issue(confirmation.employee)}}}>
      {confirmation?.action==='disable'?'El empleado dejará de tener acceso a la atención.':confirmation?.employee.status==='ACTIVE'?'El acceso anterior dejará de funcionar. Comparte la nueva invitación con el empleado.':'Se generará un acceso de un solo uso. Cualquier invitación anterior quedará invalidada.'}
    </ConfirmDialog>
  </div>
}
