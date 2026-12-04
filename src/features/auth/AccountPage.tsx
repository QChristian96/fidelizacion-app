import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'

import { Alert, FormField, LoadingMessage, PageHeader, StatusBadge, inputClassName, primaryButtonClassName, secondaryButtonClassName } from '../../components/ui'
import { supabase } from '../../integrations/supabase/client'
import { getMyContext } from '../../integrations/supabase/rpc'
import type { MyContext } from '../../integrations/supabase/types'
import { describeAuthError, useSession } from './session'

export function AccountPage() {
  const state = useSession()
  return <AccountPageContent key={state.session?.user.id ?? 'visitor'} {...state} />
}

function AccountPageContent({ session, loading }: ReturnType<typeof useSession>) {
  const navigate = useNavigate()
  const [context, setContext] = useState<MyContext | null>(null)
  const [contextError, setContextError] = useState<string | null>(null)
  const [linkEmail, setLinkEmail] = useState('')
  const [linkMessage, setLinkMessage] = useState<string | null>(null)
  const [linkError, setLinkError] = useState<string | null>(null)
  const [linking, setLinking] = useState(false)

  useEffect(() => {
    if (!session) {
      return
    }

    let active = true
    getMyContext()
      .then((value) => {
        if (active && value.user_id === session.user.id) {
          setContext(value)
          setContextError(null)
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setContextError(error instanceof Error ? error.message : 'No pudimos cargar tu contexto.')
        }
      })

    return () => {
      active = false
    }
  }, [session])

  async function handleLogout() {
    if (session?.user.is_anonymous && !window.confirm('Si cierras esta sesión de invitado, podrías perder el acceso a tus tarjetas. ¿Continuar?')) return
    await supabase.auth.signOut()
    navigate('/')
  }

  async function handleLinkEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLinking(true)
    setLinkError(null)
    setLinkMessage(null)

    const { error } = await supabase.auth.updateUser({ email: linkEmail.trim() })

    setLinking(false)

    if (error) {
      setLinkError(describeAuthError(error.message))
      return
    }

    setLinkMessage('Enviamos un correo de confirmación. La vinculación asocia el correo a esta identidad; la recuperación en otro dispositivo se habilitará más adelante.')
  }

  if (loading) {
    return (
      <section className="mx-auto max-w-3xl px-5 py-14 sm:px-8">
        <LoadingMessage>Cargando tu cuenta…</LoadingMessage>
      </section>
    )
  }

  if (!session) {
    return (
      <section className="mx-auto max-w-xl px-5 py-14 sm:px-8">
        <PageHeader eyebrow="Cuenta" title="Inicia sesión para continuar" />
        <div className="mt-8 flex flex-wrap gap-3">
          <Link className={primaryButtonClassName} to="/ingresar">
            Ingresar
          </Link>
          <Link className={secondaryButtonClassName} to="/registro">
            Crear cuenta
          </Link>
        </div>
      </section>
    )
  }

  const isGuest = session.user.is_anonymous === true

  return (
    <section className="mx-auto max-w-3xl space-y-8 px-5 py-14 sm:px-8">
      <PageHeader
        eyebrow="Cuenta"
        title={isGuest ? 'Sesión de invitado' : 'Tu cuenta'}
        description={isGuest ? 'Conserva esta sesión para volver a tus tarjetas.' : 'Gestiona tus negocios y tus tarjetas.'}
      />

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <dl className="grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">Correo</dt>
            <dd className="mt-1 break-all font-semibold text-slate-900">{session.user.email ?? 'Sin correo vinculado'}</dd>
          </div>
          <div>
            <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">Tipo de identidad</dt>
            <dd className="mt-1 font-semibold text-slate-900">{isGuest ? 'Invitado' : 'Permanente'}</dd>
          </div>
          <div>
            <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">Rol de plataforma</dt>
            <dd className="mt-1 font-semibold text-slate-900">{context?.is_platform_admin ? 'Administrador' : 'Usuario'}</dd>
          </div>
        </dl>

        <div className="mt-6 flex flex-wrap gap-3">
          <button className={secondaryButtonClassName} type="button" onClick={handleLogout}>
            Cerrar sesión
          </button>
          {!isGuest && <Link className={primaryButtonClassName} to="/panel">Mi negocio</Link>}
          {context?.is_platform_admin ? (
            <Link className={primaryButtonClassName} to="/admin">
              Revisión de negocios
            </Link>
          ) : null}
        </div>
      </div>

      {isGuest ? (
        <div className="space-y-4 rounded-2xl border border-amber-200 bg-amber-50 p-6">
          <h2 className="text-lg font-bold text-amber-950">Vincula un correo (opcional)</h2>
          <p className="text-sm leading-6 text-amber-900">
            Si eliminas la sesión de este dispositivo o borras los datos del navegador, perderás esta
            identidad y tus beneficios. Vincular un correo no habilita todavía la recuperación en otro
            dispositivo; esa función todavía no está disponible.
          </p>
          {linkMessage ? <Alert tone="success">{linkMessage}</Alert> : null}
          {linkError ? <Alert tone="error">{linkError}</Alert> : null}
          <form className="flex flex-col gap-3 sm:flex-row sm:items-end" onSubmit={handleLinkEmail}>
            <div className="flex-1">
              <FormField label="Correo electrónico">
                <input
                  className={inputClassName}
                  type="email"
                  required
                  value={linkEmail}
                  onChange={(event) => setLinkEmail(event.target.value)}
                />
              </FormField>
            </div>
            <button className={primaryButtonClassName} type="submit" disabled={linking}>
              {linking ? 'Enviando…' : 'Vincular correo'}
            </button>
          </form>
        </div>
      ) : null}

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold">Negocios y afiliaciones</h2>
        {contextError ? <div className="mt-4"><Alert tone="error">{contextError}</Alert></div> : null}
        {!context && !contextError ? <div className="mt-4"><LoadingMessage /></div> : null}
        {context && context.memberships.length === 0 && context.enrollments.length === 0 ? (
          <p className="mt-3 text-sm text-slate-600">Aún no participas en ningún negocio.</p>
        ) : null}
        {context && context.memberships.length > 0 ? (
          <ul className="mt-4 space-y-3">
            {context.memberships.map((membership) => (
              <li key={membership.business_id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3">
                <div>
                  <p className="font-semibold">{membership.business_name}</p>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{membership.roles.join(', ')}</p>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge status={membership.business_status} />
                  <Link className="text-sm font-bold text-teal-700 underline-offset-4 hover:underline" to={`/panel/${membership.business_id}`}>
                    Gestionar
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        ) : null}
        {context && context.enrollments.length > 0 ? (
          <ul className="mt-4 space-y-3">
            {context.enrollments.map((enrollment) => (
              <li key={enrollment.enrollment_id} className="rounded-xl border border-slate-200 px-4 py-3">
                <p className="font-semibold">{enrollment.business_name}</p>
                <Link className="font-semibold text-emerald-800 underline" to={'/tarjetas/' + enrollment.business_id}>Ver mi tarjeta</Link>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  )
}
