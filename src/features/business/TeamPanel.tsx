import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { BottomSheet } from '../../components/BottomSheet'
import { Icon } from '../../components/Icon'
import { Alert, FormField, LoadingMessage, inputClassName, primaryButtonClassName, secondaryButtonClassName } from '../../components/ui'
import { createEmployee, disableEmployee, listEmployees } from '../../integrations/supabase/rpc'
import type { EmployeeSummary } from '../../integrations/supabase/rpc'

export function TeamPanel({ businessId, eligible }: { businessId: string; eligible: boolean }) {
  const [rows, setRows] = useState<EmployeeSummary[] | null>(null)
  const [error, setError] = useState('')
  const [sheetError, setSheetError] = useState('')
  const [revision, setRevision] = useState(0)
  const [page, setPage] = useState(0)
  const [sheet, setSheet] = useState<'add' | EmployeeSummary | null>(null)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  const pending = useRef<{ name: string; key: string } | null>(null)

  useEffect(() => {
    let live = true
    void listEmployees(businessId).then(data => { if (live) { setRows(data); setError('') } }).catch(() => { if (live) setError('No pudimos consultar tu equipo.') })
    return () => { live = false }
  }, [businessId, revision])

  function reload() { setRows(null); setError(''); setRevision(n => n + 1) }
  function close() { if (!busyRef.current) { setSheet(null); setSheetError('') } }
  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busyRef.current || !eligible || !name.trim()) return
    const clean = name.trim()
    if (pending.current && pending.current.name !== clean) { setSheetError('Primero confirma la solicitud anterior con el mismo nombre.'); return }
    const request = pending.current ?? { name: clean, key: crypto.randomUUID() }
    pending.current = request
    busyRef.current = true; setBusy(true); setSheetError('')
    try {
      await createEmployee(businessId, request.name, request.key)
      pending.current = null; setName(''); setSheet(null); setPage(0); reload()
    } catch {
      setSheetError('No pudimos confirmar el registro. Reintenta con el mismo nombre para evitar duplicados.')
    } finally { busyRef.current = false; setBusy(false) }
  }
  async function deactivate(employee: EmployeeSummary) {
    if (busyRef.current) return
    busyRef.current = true; setBusy(true); setSheetError('')
    try { await disableEmployee(businessId, employee.id); setSheet(null); reload() }
    catch { setSheetError('No pudimos confirmar el cambio. Reintenta.') }
    finally { busyRef.current = false; setBusy(false) }
  }
  const currentPage = Math.min(page, Math.max(0, Math.ceil((rows?.length ?? 0) / 3) - 1))
  return <div className="space-y-3">
    <button type="button" className={primaryButtonClassName+' w-full'} disabled={!eligible || busy} onClick={() => { setSheetError(''); setSheet('add') }}>Agregar empleado</button>
    {!eligible && <Alert tone="info">Podrás agregar empleados cuando tu negocio esté activo.</Alert>}
    {error ? <><Alert tone="error">{error}</Alert><button type="button" className={secondaryButtonClassName+' w-full'} onClick={reload}>Reintentar</button></> : rows === null ? <LoadingMessage/> : rows.length === 0 ? <p className="text-sm text-fidelia-muted">Si atiendes solo, no necesitas agregar empleados.</p> : <>
      {rows.slice(currentPage*3,currentPage*3+3).map(employee => <button key={employee.id} type="button" onClick={() => { setSheetError(''); setSheet(employee) }} className="flex min-h-16 w-full items-center gap-3 rounded-xl border border-fidelia-line bg-white p-3 text-left">
        <Icon name="user" className="size-6 shrink-0 text-fidelia-brand"/><span className="min-w-0 flex-1"><span className="block break-words font-bold">{employee.name}</span><span className="block break-words text-xs text-fidelia-muted">{employee.status==='PENDING'?'Por activar':employee.status==='DISABLED'?'Desactivado':'Activo'} · {employee.branch_name}</span></span><Icon name="chevron" className="size-4 shrink-0"/>
      </button>)}
      {rows.length>3 && <div className="flex items-center justify-between gap-2"><button type="button" className={secondaryButtonClassName} disabled={currentPage===0} onClick={()=>setPage(currentPage-1)}>Anterior</button><span className="text-xs">{currentPage+1}/{Math.ceil(rows.length/3)}</span><button type="button" className={secondaryButtonClassName} disabled={(currentPage+1)*3>=rows.length} onClick={()=>setPage(currentPage+1)}>Siguiente</button></div>}
    </>}
    <BottomSheet open={sheet!==null} title={sheet==='add'?'Nuevo empleado':sheet?.name??'Mi equipo'} onClose={close} dismissOnBackdrop={!busy}>
      {sheetError && <Alert tone="error">{sheetError}</Alert>}
      {sheet==='add' ? <form className="space-y-3" onSubmit={add}>
        <FormField label="Nombre"><input className={inputClassName} value={name} onChange={e=>setName(e.target.value)} maxLength={60} required disabled={busy}/></FormField>
        <p className="text-sm text-fidelia-muted">Se asignará al local principal. El acceso se habilitará cuando esté disponible la activación.</p>
        <button type="submit" className={primaryButtonClassName+' w-full'} disabled={busy||!name.trim()}>{busy?'Guardando…':'Agregar'}</button>
      </form> : sheet && <div className="space-y-3">
        <p className="text-sm text-fidelia-muted">{sheet.status==='PENDING'?'Por activar':sheet.status==='DISABLED'?'Desactivado':'Activo'} · {sheet.branch_name}</p>
        {sheet.status==='PENDING' && <><p className="text-sm">Puedes desactivar este registro antes de habilitar su acceso.</p><button type="button" className={secondaryButtonClassName+' w-full'} disabled={busy} onClick={()=>void deactivate(sheet)}>{busy?'Guardando…':'Desactivar registro'}</button></>}
        <button type="button" className={secondaryButtonClassName+' w-full'} disabled={busy} onClick={close}>Cerrar</button>
      </div>}
    </BottomSheet>
  </div>
}
