import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { AccessHeading } from '../../components/AccessHeading'
import { Icon } from '../../components/Icon'
import { GuestSessionNotice } from '../../components/GuestSessionNotice'
import { Alert, LoadingMessage, PageHeader, StatusBadge, primaryButtonClassName, secondaryButtonClassName } from '../../components/ui'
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
          setContextError('No pudimos cargar tu cuenta. Vuelve a intentarlo.')
          return
        }
        setContext(value)
        setContextError(null)
      })
      .catch(() => { if (active) setContextError('No pudimos cargar tu cuenta.') })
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
    if (session?.user.is_anonymous) {
      logoutDialog.current?.showModal()
      cancelLogout.current?.focus()
    } else {
      void handleLogout()
    }
  }

  if (loading) return <section className="mx-auto max-w-3xl px-4 py-6 sm:px-8"><LoadingMessage>Cargando tu cuenta…</LoadingMessage></section>
  if (!session) return <section className="mx-auto max-w-xl space-y-4 px-4 py-6 sm:px-8"><PageHeader eyebrow="Cuenta" title="Inicia sesión para continuar" /><div className="flex flex-wrap gap-2"><Link className={primaryButtonClassName} to="/ingresar">Ingresar</Link><Link className={secondaryButtonClassName} to="/registro">Crear cuenta</Link></div></section>

  const isGuest = session.user.is_anonymous === true

  return <section className="mx-auto w-full max-w-lg space-y-3 px-[18px] py-5 sm:py-8">
    <AccessHeading eyebrow="Mi perfil" title="Cuenta" description="Gestiona tu acceso a FIDELIA." />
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

    {!isGuest && <section className="rounded-2xl border border-slate-200 bg-white p-3">
      <div className="flex items-center justify-between gap-2"><h2 className="flex items-center gap-2 font-bold"><Icon name="store" className="size-5 text-teal-800" />Mis negocios</h2><Link className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-teal-800" to="/panel">Mi negocio<Icon name="chevron" className="size-4" /></Link></div>
      {context?.memberships.map(membership => <Link key={membership.business_id} className="flex min-h-14 items-center gap-2 border-t border-slate-100 py-2" to={'/panel/' + membership.business_id}>
        <span className="min-w-0 flex-1 break-words text-sm font-semibold">{membership.business_name}</span>
        <StatusBadge status={membership.business_status} /><Icon name="chevron" className="size-4 shrink-0 text-slate-500" />
      </Link>)}
      {context && context.memberships.length === 0 && <p className="text-sm text-slate-600">Aún no tienes negocios registrados.</p>}
    </section>}
    {context?.is_platform_admin && <Link className={secondaryButtonClassName + ' w-full gap-2'} to="/admin"><Icon name="shield" />Revisión de negocios<Icon name="chevron" className="ml-auto size-4" /></Link>}

    <section className="rounded-2xl border border-slate-200 bg-white p-3">
      <Link to="/tarjetas" className="flex min-h-11 items-center gap-2"><Icon name="card" className="size-5 text-teal-800" /><h2 className="flex-1 font-bold">Mis tarjetas</h2>{context && <span className="text-sm font-semibold text-slate-600">{context.enrollments.length}</span>}<Icon name="chevron" className="size-4 text-slate-500" /></Link>
      {context?.enrollments.map(enrollment => <Link key={enrollment.enrollment_id} to={'/tarjetas/' + enrollment.business_id} className="flex min-h-12 items-center gap-2 border-t border-slate-100 py-2">
        <span className="min-w-0 flex-1 break-words text-sm font-semibold">{enrollment.business_name}</span><Icon name="chevron" className="size-4 shrink-0 text-slate-500" />
      </Link>)}
      {context && context.enrollments.length === 0 && <p className="py-1 text-sm text-slate-600">Aún no tienes tarjetas.</p>}
    </section>

    <details className="rounded-xl border border-slate-200 bg-white px-3 py-1">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-semibold [&::-webkit-details-marker]:hidden"><Icon name="help" className="size-5 text-slate-600" /><span className="flex-1">Ayuda</span><Icon name="chevron" className="size-4 text-slate-500" /></summary>
      <p className="pb-3 text-sm text-slate-600">Para obtener otra tarjeta, abre el enlace o escanea el QR que te entrega el negocio.</p>
      <Link to="/unirse" className="mb-2 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-teal-800"><Icon name="plus" />Obtener otra tarjeta</Link>
    </details>

    {!isGuest && logoutError && <Alert tone="error">{logoutError}</Alert>}
    <button ref={logoutTrigger} type="button" disabled={loggingOut} onClick={requestLogout} className="flex min-h-12 w-full items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-sm font-semibold text-red-800 hover:bg-red-50 disabled:opacity-50"><Icon name="logout" />{loggingOut ? 'Cerrando sesión…' : 'Cerrar sesión'}</button>

    {!isGuest && context?.memberships.some(m => m.roles.includes('OWNER')) && <Link className={secondaryButtonClassName+' w-full'} to={context.memberships.filter(m=>m.roles.includes('OWNER')).length === 1 ? '/panel/'+context.memberships.find(m=>m.roles.includes('OWNER'))!.business_id+'?vista=gestion' : '/panel'}>Volver a gestión</Link>}
    <dialog ref={logoutDialog} aria-labelledby="logout-title" aria-describedby="logout-warning" onCancel={event => { if (loggingOut) event.preventDefault() }} onClose={() => logoutTrigger.current?.focus()} className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-md overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-xl backdrop:bg-slate-950/40">
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-amber-100 text-amber-900"><Icon name="alert" className="size-6" /></span>
        <div className="min-w-0 flex-1"><h2 id="logout-title" className="font-bold">¿Cerrar sesión?</h2><p id="logout-warning" className="mt-1 text-sm leading-6 text-slate-700">Puedes perder el acceso a tus tarjetas de invitado. Todavía no podemos recuperarlas si cierras esta sesión.</p></div>
      </div>
      {logoutError && <div className="mt-3"><Alert tone="error">{logoutError}</Alert></div>}
      <div className="mt-4 grid gap-2 min-[360px]:grid-cols-2">
        <button ref={cancelLogout} type="button" disabled={loggingOut} className={primaryButtonClassName} onClick={() => logoutDialog.current?.close()}>Conservar sesión</button>
        <button type="button" disabled={loggingOut} className="inline-flex min-h-11 items-center justify-center rounded-lg border border-red-200 px-3 py-2 text-sm font-bold text-red-800 hover:bg-red-50 disabled:opacity-50" onClick={() => void handleLogout()}>{loggingOut ? 'Cerrando…' : 'Cerrar sesión'}</button>
      </div>
    </dialog>
  </section>
}
