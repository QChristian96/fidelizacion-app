import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'

import { AccessHeading } from '../../components/AccessHeading'
import { Icon } from '../../components/Icon'
import { GuestSessionNotice } from '../../components/GuestSessionNotice'
import { Alert, LoadingMessage, PageHeader, primaryButtonClassName, secondaryButtonClassName } from '../../components/ui'
import { supabase } from '../../integrations/supabase/client'
import { getMyContext } from '../../integrations/supabase/rpc'
import type { MyContext } from '../../integrations/supabase/types'
import { useSession } from './session'

export function AccountPage() {
  const state = useSession()
  return <AccountPageContent key={state.session?.user.id ?? 'visitor'} {...state} />
}

function AccountPageContent({ session, loading }: ReturnType<typeof useSession>) {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const returnBusiness = params.get('negocio')
  const customerMode = params.get('modo') === 'cliente' || session?.user.is_anonymous === true
  const profileSection = params.get('seccion') === 'ayuda' ? 'ayuda' : customerMode && params.get('seccion') === 'proteccion' ? 'proteccion' : null
  const [context, setContext] = useState<MyContext | null>(null)
  const [contextError, setContextError] = useState<string | null>(null)
  const [logoutError, setLogoutError] = useState<string | null>(null)
  const [loggingOut, setLoggingOut] = useState(false)
  const logoutBusy = useRef(false)
  const logoutDialog = useRef<HTMLDialogElement>(null)
  const cancelLogout = useRef<HTMLButtonElement>(null)
  const logoutTrigger = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!session) return
    let active = true
    getMyContext()
      .then(value => {
        if (!active) return
        if (value.user_id !== session.user.id) {
          setContext(null)
          setContextError('No pudimos cargar tu cuenta. Vuelve a intentarlo.')
          return
        }
        setContext(value)
        setContextError(null)
      })
      .catch(() => { if (active) { setContext(null); setContextError('No pudimos cargar tu cuenta.') } })
    return () => { active = false }
  }, [session])

  async function handleLogout() {
    if (logoutBusy.current) return
    logoutBusy.current = true
    setLoggingOut(true)
    setLogoutError(null)
    try {
      const { error } = await supabase.auth.signOut()
      if (error) throw error
      logoutDialog.current?.close()
      navigate('/')
    } catch {
      setLogoutError('No pudimos cerrar la sesión. Inténtalo de nuevo.')
    } finally {
      logoutBusy.current = false
      setLoggingOut(false)
    }
  }

  function requestLogout() {
    if (logoutBusy.current) return
    setLogoutError(null)
    logoutDialog.current?.showModal()
    cancelLogout.current?.focus()
  }

  if (loading) return <section className="mx-auto max-w-3xl px-4 py-6 sm:px-8"><LoadingMessage>Cargando tu cuenta…</LoadingMessage></section>
  if (!session) return <section className="mx-auto max-w-xl space-y-4 px-4 py-6 sm:px-8"><PageHeader eyebrow="Cuenta" title="Inicia sesión para continuar" /><div className="flex flex-wrap gap-2"><Link className={primaryButtonClassName} to="/ingresar">Ingresar</Link><Link className={secondaryButtonClassName} to="/registro">Crear cuenta</Link></div></section>

  const isGuest = session.user.is_anonymous === true
  const ownerMemberships = context?.memberships.filter(m => m.roles.includes('OWNER')) ?? []
  const returnMembership = ownerMemberships.find(m => m.business_id === returnBusiness) ?? (ownerMemberships.length === 1 ? ownerMemberships[0] : undefined)
  const profileUrl = '/cuenta'+(customerMode?'?modo=cliente':returnMembership?'?negocio='+encodeURIComponent(returnMembership.business_id):'')
  const helpUrl = profileUrl+(profileUrl.includes('?')?'&':'?')+'seccion=ayuda'
  const protectionUrl = '/cuenta?modo=cliente&seccion=proteccion'

  return <section className="mx-auto w-full max-w-lg space-y-3 px-[18px] py-5 sm:py-8">
    <AccessHeading eyebrow="Cuenta personal" title={profileSection === "proteccion" ? "Protege tus tarjetas" : profileSection ? "Ayuda" : customerMode ? "Mi cuenta" : "Mi perfil"} />
    {profileSection === 'proteccion' ? <>
      <section className="space-y-3 rounded-2xl border border-fidelia-line bg-white p-4"><Icon name="shield" className="size-8 text-fidelia-brand"/><h2 className="font-bold">{isGuest ? 'La vinculación de cuentas aún no está disponible' : 'Tu acceso registrado'}</h2><p className="text-sm text-fidelia-muted">{isGuest ? 'Por ahora conserva esta sesión y los datos del navegador. Crear otra cuenta no transfiere automáticamente tus tarjetas actuales.' : 'Puedes volver a ingresar con tu cuenta. La recuperación de contraseña estará disponible en una próxima etapa.'}</p></section>
      {isGuest && <GuestSessionNotice />}
      <Link className={secondaryButtonClassName+' w-full'} to={profileUrl}>Volver a mi cuenta</Link>
    </> : profileSection ? <>
      <Link className={secondaryButtonClassName+' w-full'} to={profileUrl}>Volver a mi perfil</Link>
      <section className="space-y-3 rounded-2xl border border-fidelia-line bg-white p-4"><h2 className="font-bold">¿Cómo obtengo otra tarjeta?</h2><p className="text-sm text-fidelia-muted">Abre el enlace o escanea el QR que te entrega el negocio.</p><Link to="/unirse" className={secondaryButtonClassName+' w-full'}>Obtener otra tarjeta</Link></section>
      {customerMode && <section className="space-y-2 rounded-2xl border border-fidelia-line bg-white p-4"><h2 className="font-bold">¿Cómo recibo sellos?</h2><p className="text-sm text-fidelia-muted">En Mis tarjetas, pulsa Mi código del negocio y muéstralo en caja. Si no pueden leer el QR, muestra los seis dígitos del código personal. Consulta tu saldo después de una compra válida.</p><h2 className="font-bold">¿Cómo recibo mi premio?</h2><p className="text-sm text-fidelia-muted">Consulta la meta y disponibilidad en tu tarjeta. El canje aún no está habilitado.</p></section>}
      {!isGuest && !customerMode && <section className="space-y-2 rounded-2xl border border-fidelia-line bg-white p-4"><h2 className="font-bold">¿Cómo atiendo a un cliente?</h2><p className="text-sm text-fidelia-muted">En Inicio de tu negocio, escanea su tarjeta o ingresa el código manual y registra una compra válida.</p></section>}
      {isGuest && <GuestSessionNotice />}
    </> : <>
    <div className="flex min-w-0 items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-teal-50 text-teal-800"><Icon name="user" className="size-7" /></span>
      <div className="min-w-0">
        <h2 className="break-words font-bold">{isGuest ? 'Hola, cliente' : 'Tu cuenta registrada'}</h2>
        <p className="break-all text-sm text-slate-600">{isGuest ? 'Modo invitado' : session.user.email ?? 'Cuenta registrada'}</p>
      </div>
    </div>

    {isGuest && <GuestSessionNotice />}

    {contextError && <div className="space-y-2"><Alert tone="error">{contextError}</Alert><button type="button" className={secondaryButtonClassName} onClick={() => window.location.reload()}>Reintentar</button></div>}
    {!context && !contextError && <LoadingMessage>Cargando tu cuenta…</LoadingMessage>}

    <section className="divide-y divide-fidelia-line rounded-2xl border border-fidelia-line bg-white px-3">
      {!isGuest && (!customerMode || ownerMemberships.length>0) && <Link to="/panel" className="flex min-h-12 items-center gap-3 py-2"><Icon name="store" className="size-5 shrink-0 text-fidelia-brand"/><span className="min-w-0 flex-1 text-sm font-semibold">Mis negocios</span>{context && <span className="text-xs text-fidelia-muted">{ownerMemberships.length}</span>}<Icon name="chevron" className="size-4 shrink-0"/></Link>}
      {!customerMode && <Link to="/tarjetas" className="flex min-h-12 items-center gap-3 py-2"><Icon name="card" className="size-5 shrink-0 text-fidelia-brand"/><span className="min-w-0 flex-1 text-sm font-semibold">Mis tarjetas personales</span>{context && <span className="text-xs text-fidelia-muted">{context.enrollments.length}</span>}<Icon name="chevron" className="size-4 shrink-0"/></Link>}
      {customerMode && isGuest && <Link to={protectionUrl} className="flex min-h-12 items-center gap-3 py-2"><Icon name="lock" className="size-5 shrink-0 text-fidelia-brand"/><span className="min-w-0 flex-1 text-sm font-semibold">Cómo conservar mis tarjetas</span><Icon name="chevron" className="size-4 shrink-0"/></Link>}
      {customerMode && context?.is_platform_admin && <Link to="/admin" className="flex min-h-12 items-center gap-3 py-2"><Icon name="shield" className="size-5 shrink-0 text-fidelia-brand"/><span className="flex-1 text-sm font-semibold">Volver a revisión de negocios</span><Icon name="chevron" className="size-4 shrink-0"/></Link>}
      <Link to={helpUrl} className="flex min-h-12 items-center gap-3 py-2"><Icon name="help" className="size-5 shrink-0 text-fidelia-brand"/><span className="flex-1 text-sm font-semibold">Ayuda</span><Icon name="chevron" className="size-4 shrink-0"/></Link>
      {!customerMode && context?.is_platform_admin && <Link to="/admin" className="flex min-h-12 items-center gap-3 py-2"><Icon name="shield" className="size-5 shrink-0 text-fidelia-brand"/><span className="min-w-0 flex-1 text-sm font-semibold">Revisión de negocios</span><Icon name="chevron" className="size-4 shrink-0"/></Link>}
    </section>

    {logoutError && <Alert tone="error">{logoutError}</Alert>}
    <button ref={logoutTrigger} type="button" disabled={loggingOut} onClick={requestLogout} className="flex min-h-12 w-full items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-sm font-semibold text-red-800 hover:bg-red-50 disabled:opacity-50"><Icon name="logout" />{loggingOut ? 'Cerrando sesión…' : 'Cerrar sesión'}</button>

    {customerMode && <Link className={secondaryButtonClassName+' w-full'} to="/tarjetas">Volver a mis tarjetas</Link>}
    {!customerMode && !isGuest && ownerMemberships.length>0 && <Link className={secondaryButtonClassName+' w-full'} to={returnMembership?'/panel/'+returnMembership.business_id:'/panel'}>Volver a mi negocio</Link>}
    </>}
    <dialog ref={logoutDialog} aria-labelledby="logout-title" aria-describedby="logout-warning" onCancel={event => { if (loggingOut) event.preventDefault() }} onClose={() => logoutTrigger.current?.focus()} className="fixed inset-x-0 top-auto bottom-0 mx-auto my-0 max-h-[calc(100dvh_-_1rem)] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-[25px] border-0 bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-xl backdrop:bg-fidelia-dark/60">
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-amber-100 text-amber-900"><Icon name="alert" className="size-6" /></span>
        <div className="min-w-0 flex-1"><h2 id="logout-title" className="font-bold">¿Cerrar sesión?</h2><p id="logout-warning" className="mt-1 text-sm leading-6 text-slate-700">{isGuest ? 'Puedes perder el acceso a tus tarjetas de invitado. Todavía no podemos recuperarlas si cierras esta sesión.' : 'Podrás volver a ingresar con tu cuenta cuando lo necesites.'}</p></div>
      </div>
      {logoutError && <div className="mt-3"><Alert tone="error">{logoutError}</Alert></div>}
      <div className="mt-4 grid gap-2 min-[360px]:grid-cols-2">
        <button ref={cancelLogout} type="button" disabled={loggingOut} className={primaryButtonClassName} onClick={() => logoutDialog.current?.close()}>Conservar sesión</button>
        <button type="button" disabled={loggingOut} className="inline-flex min-h-11 items-center justify-center rounded-lg border border-red-200 px-3 py-2 text-sm font-bold text-red-800 hover:bg-red-50 disabled:opacity-50" onClick={() => void handleLogout()}>{loggingOut ? 'Cerrando…' : 'Cerrar sesión'}</button>
      </div>
    </dialog>
  </section>
}
