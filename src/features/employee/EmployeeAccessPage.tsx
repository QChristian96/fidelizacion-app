import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { Alert, FormField, inputClassName, primaryButtonClassName, secondaryButtonClassName } from '../../components/ui'
import { getEmployeeClient } from '../../integrations/supabase/client'
import { EmployeeOperations } from './EmployeeOperations'
import { randomAccessToken, isAccessToken } from './employeeTokens'

type Access = { employee_id: string; name: string; business_id: string; business_name?: string }
const secretKey = (uid: string) => 'fidelia.employee.secret.' + uid

// Read the fragment once, then remove it from the address bar. Never send it as a URL query.
function initialInvitation() {
  const value = new URLSearchParams(window.location.hash.slice(1)).get('activar')
  return isAccessToken(value) ? value : ''
}

export function EmployeeAccessPage() {
  const [invitation, setInvitation] = useState(initialInvitation)
  const [activating, setActivating] = useState(() => Boolean(initialInvitation()))
  const [pin, setPin] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [replaceConfirm,setReplaceConfirm]=useState(false)
  const [access, setAccess] = useState<Access | null>(null)
  const [operation, setOperation] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const running = useRef(false)
  useEffect(() => {
    if (window.location.hash) window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
  }, [])

  useEffect(() => {
    if (!operation) return
    let live = true
    const client = getEmployeeClient()
    const validate = async () => {
      try {
        const { data, error } = await client.rpc('get_employee_access', { operation_token: operation })
        if (live && (error || !data?.ok)) { setAccess(null); setOperation(''); setError('Tu acceso está bloqueado o ya no está disponible.') }
      } catch { if (live) { setAccess(null); setOperation(''); setError('No pudimos verificar tu acceso. Ingresa nuevamente.') } }
    }
    let idle: ReturnType<typeof setTimeout>
    const renewIdle = () => {
      clearTimeout(idle)
      idle = setTimeout(() => {
        if (!live) return
        setAccess(null); setOperation('')
        void client.rpc('lock_employee', { operation_token: operation }).then(() => undefined, () => undefined)
      }, 15 * 60 * 1000)
    }
    const onVisible = () => { if (document.visibilityState === 'visible') void validate() }
    renewIdle()
    window.addEventListener('pointerdown', renewIdle)
    window.addEventListener('keydown', renewIdle)
    document.addEventListener('visibilitychange', onVisible)
    const interval = setInterval(() => void validate(), 30000)
    return () => { live = false; clearTimeout(idle); clearInterval(interval); window.removeEventListener('pointerdown', renewIdle); window.removeEventListener('keydown', renewIdle); document.removeEventListener('visibilitychange', onVisible) }
  }, [operation])

  const onUnauthorized = useCallback(() => { setAccess(null); setOperation(''); setError('Tu acceso ya no está disponible. Consulta con el propietario.') }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (running.current) return
    if (!/^\d{6}$/.test(pin)) { setError('Ingresa un PIN de seis dígitos.'); return }
    if (activating && (!isAccessToken(invitation) || pin !== confirmation || /^(\d)\1{5}$/.test(pin) || ['123456','654321','012345'].includes(pin))) { setError('Revisa el código de invitación y elige un PIN válido que coincida en ambos campos.'); return }
    running.current = true; setBusy(true); setError('')
    try {
      const client = getEmployeeClient()
      const existing = await client.auth.getSession()
      if (existing.error) throw new Error('session')
      let session = existing.data.session
      if (activating && !session) {
        const signed = await client.auth.signInAnonymously()
        if (signed.error || !signed.data.session) throw new Error('session')
        session = signed.data.session
      }
      if (!session || !session.user.is_anonymous) { setError('Necesitas una invitación del propietario para activar este navegador.'); return }
      const key = secretKey(session.user.id)
      let secret = localStorage.getItem(key)
      if (!isAccessToken(secret) && activating) {
        secret = randomAccessToken()
        localStorage.setItem(key, secret)
      }
      if (!isAccessToken(secret)) { setError('No encontramos tu acceso en este navegador. Solicita una nueva invitación.'); return }
      if (activating) {
        const activated = await client.rpc('activate_employee', { activation_token: invitation, pin, browser_secret: secret })
        if (activated.error) throw new Error('activation')
        if (!activated.data?.ok) { setError('No pudimos activar la invitación. Comprueba su vigencia o solicita una nueva.'); return }
        setActivating(false); setInvitation(''); setConfirmation('')
      }
      const token = randomAccessToken()
      const unlocked = await client.rpc('unlock_employee', { pin, browser_secret: secret, operation_token: token })
      if (unlocked.error) throw new Error('unlock')
      if (!unlocked.data?.ok) { setError(unlocked.data?.error === 'locked' ? 'Demasiados intentos. Intenta nuevamente en 15 minutos.' : 'PIN incorrecto o acceso no disponible.'); return }
      setOperation(token); setAccess(unlocked.data as Access); setPin(''); setConfirmation('')
    } catch { setError('No pudimos confirmar el acceso. Comprueba tu conexión y reintenta.') }
    finally { running.current = false; setBusy(false) }
  }
  async function lock() {
    if (running.current) return
    running.current = true; setBusy(true); setAccess(null); setOperation(''); setPin('')
    try { const result = await getEmployeeClient().rpc('lock_employee', { operation_token: operation }); if (result.error || !result.data?.ok) setError('Se cerró la pantalla. No pudimos confirmar el bloqueo en el servidor.') }
    catch { setError('Se cerró la pantalla. No pudimos confirmar el bloqueo en el servidor.') }
    finally { running.current = false; setBusy(false) }
  }
  async function newAccess() {
    if (running.current) return
    running.current = true; setBusy(true); setError('')
    try {
      const client = getEmployeeClient()
      const existing = await client.auth.getSession()
      if (existing.error) throw new Error('session')
      if (existing.data.session) {
        const signed = await client.auth.signOut({scope:'local'})
        if (signed.error) throw new Error('signout')
        localStorage.removeItem(secretKey(existing.data.session.user.id))
      }
      setActivating(true); setPin(''); setConfirmation('')
    } catch { setError('No pudimos preparar el nuevo acceso. Reintenta.') }
    finally { running.current = false; setBusy(false) }
  }
  return <div className="min-h-dvh bg-fidelia-bg text-fidelia-ink">
    <header className="border-b border-fidelia-line bg-white px-4 py-3"><div className="mx-auto flex max-w-md items-center gap-3"><span className="grid size-9 place-items-center rounded-xl bg-fidelia-brand font-bold text-white">F</span><span className="text-lg font-bold">FIDELIA</span><span className="ml-auto text-xs text-fidelia-muted">Empleado</span></div></header>
    <main className="mx-auto max-w-md space-y-3 px-[18px] py-5">
      {error && <Alert tone="error">{error}</Alert>}
      {access ? <section className="space-y-3 rounded-[20px] border border-fidelia-line bg-white p-4">
        <h1 className="text-2xl font-bold">Atención</h1>
        <p className="text-sm text-fidelia-muted">{access.business_name} · {access.name}</p>
        <EmployeeOperations businessId={access.business_id} operationToken={operation} onUnauthorized={onUnauthorized}/>
        <button className={secondaryButtonClassName+' w-full'} type="button" onClick={()=>void lock()}>Bloquear acceso</button>
      </section> : <section className="space-y-3 rounded-[20px] border border-fidelia-line bg-white p-4">
        <h1 className="text-2xl font-bold">{activating?'Activar acceso':'Acceso de empleado'}</h1>
        <p className="text-sm text-fidelia-muted">{activating?'Crea tu PIN personal.':'Ingresa tu PIN en este navegador.'}</p>
        <form className="space-y-3" onSubmit={submit}>
          {activating && <FormField label="Código de activación"><input className={inputClassName} value={invitation} onChange={e=>setInvitation(e.target.value.trim())} autoComplete="off" spellCheck={false} maxLength={64} required disabled={busy}/></FormField>}
          <FormField label={activating?'Nuevo PIN':'PIN personal'}><input className={inputClassName} type="password" inputMode="numeric" autoComplete="off" pattern="[0-9]{6}" maxLength={6} required value={pin} disabled={busy} onChange={e=>setPin(e.target.value.replace(/\D/g,''))}/></FormField>
          {activating && <FormField label="Repite tu PIN"><input className={inputClassName} type="password" inputMode="numeric" autoComplete="off" pattern="[0-9]{6}" maxLength={6} required value={confirmation} disabled={busy} onChange={e=>setConfirmation(e.target.value.replace(/\D/g,''))}/></FormField>}
          <button className={primaryButtonClassName+' w-full'} type="submit" disabled={busy}>{busy?'Verificando…':activating?'Activar acceso':'Ingresar'}</button>
        </form>
        {activating ? <button className={secondaryButtonClassName+' w-full'} type="button" disabled={busy} onClick={()=>{setActivating(false);setPin('');setConfirmation('');setError('')}}>Ya tengo acceso</button> : <button className={secondaryButtonClassName+' w-full'} type="button" disabled={busy} onClick={()=>setActivating(true)}>Activar nuevo acceso</button>}
        {activating && <button className={secondaryButtonClassName+' w-full'} type="button" disabled={busy} onClick={()=>setReplaceConfirm(true)}>Usar una invitación de reemplazo</button>}
        <Link className="block min-h-12 py-3 text-center text-sm font-semibold text-fidelia-brand" to="/">Volver al inicio</Link>
      </section>}
    </main>
    <ConfirmDialog open={replaceConfirm} title="Reemplazar acceso" confirmLabel="Continuar" destructive busy={busy} onCancel={()=>setReplaceConfirm(false)} onConfirm={()=>{setReplaceConfirm(false);void newAccess()}}>Se cerrará el acceso de empleado guardado en este navegador. Necesitarás una invitación nueva. No afecta tu cuenta de propietario ni tus tarjetas de cliente.</ConfirmDialog>
  </div>
}
