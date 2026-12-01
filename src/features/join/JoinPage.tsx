import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'

import { Alert, FormField, LoadingMessage, PageHeader, inputClassName, primaryButtonClassName, secondaryButtonClassName } from '../../components/ui'
import { supabase } from '../../integrations/supabase/client'
import { getMyContext, joinBusinessByManualCode, joinBusinessByQrToken } from '../../integrations/supabase/rpc'
import type { JoinResult } from '../../integrations/supabase/types'
import { describeAuthError, useSession } from '../auth/session'

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function JoinPage() {
  const { businessId } = useParams()
  const [searchParams] = useSearchParams()
  const qrToken = searchParams.get('qr')
  const navigate = useNavigate()
  const { session, loading } = useSession()
  const guestRequested = useRef(false)
  const qrAttempted = useRef(false)
  const [guestStatus, setGuestStatus] = useState<'pending' | 'done'>('pending')
  const [manualCode, setManualCode] = useState('')
  const [result, setResult] = useState<JoinResult | null>(null)
  const [businessName, setBusinessName] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [joining, setJoining] = useState(false)
  const [linkEmail, setLinkEmail] = useState('')
  const [linkMessage, setLinkMessage] = useState<string | null>(null)
  const [linkError, setLinkError] = useState<string | null>(null)
  const [linking, setLinking] = useState(false)
  const [pastedLink, setPastedLink] = useState('')

  const completeJoin = useCallback(async (join: () => Promise<JoinResult>) => {
    setJoining(true)
    setError(null)

    try {
      const joinResult = await join()

      if (!joinResult.ok) {
        setError('No pudimos validar el código. Verifica que sea correcto y que el negocio siga activo.')
        return
      }

      setResult(joinResult)

      try {
        const context = await getMyContext()
        const enrollment = context.enrollments.find(
          (candidate) => candidate.enrollment_id === joinResult.enrollment_id,
        )
        if (enrollment) {
          setBusinessName(enrollment.business_name)
        }
      } catch {
        setBusinessName(null)
      }
    } catch (joinError) {
      setError(joinError instanceof Error ? joinError.message : 'No pudimos completar la afiliación.')
    } finally {
      setJoining(false)
    }
  }, [])

  useEffect(() => {
    if (loading || session || !businessId || guestRequested.current) {
      return
    }

    guestRequested.current = true
    let active = true

    supabase.auth
      .signInAnonymously()
      .then(({ error: signInError }) => {
        if (!active) {
          return
        }
        if (signInError) {
          setError(describeAuthError(signInError.message))
        }
        setGuestStatus('done')
      })
      .catch(() => {
        if (active) {
          setError('No pudimos crear una sesión de invitado.')
          setGuestStatus('done')
        }
      })

    return () => {
      active = false
    }
  }, [loading, session, businessId])

  const sessionReady = !loading && (Boolean(session) || !businessId || guestStatus === 'done')

  useEffect(() => {
    if (!sessionReady || !session || !qrToken || qrAttempted.current) {
      return
    }

    qrAttempted.current = true
    void completeJoin(() => joinBusinessByQrToken(qrToken))
  }, [sessionReady, session, qrToken, completeJoin])

  async function handleManualSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!businessId || manualCode.length !== 6) {
      setError('Ingresa el código de seis dígitos del negocio.')
      return
    }

    await completeJoin(() => joinBusinessByManualCode(businessId, manualCode))
  }

  async function handleLinkEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLinking(true)
    setLinkError(null)
    setLinkMessage(null)

    const { error: updateError } = await supabase.auth.updateUser({ email: linkEmail.trim() })

    setLinking(false)

    if (updateError) {
      setLinkError(describeAuthError(updateError.message))
      return
    }

    setLinkMessage('Enviamos un correo de confirmación. La vinculación asocia el correo a esta identidad; la recuperación en otro dispositivo se habilitará en una entrega posterior (EV-04).')
  }

  function handleOpenPastedLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const value = pastedLink.trim()

    if (uuidPattern.test(value)) {
      navigate(`/unirse/${value}`)
      return
    }

    try {
      const url = new URL(value)
      const match = url.pathname.match(/\/unirse\/([0-9a-f-]{36})$/i)
      if (match && uuidPattern.test(match[1])) {
        navigate(`/unirse/${match[1]}${url.search}`)
        return
      }
    } catch {
      // Se informa el error genérico a continuación.
    }

    setError('El enlace no es válido. Pide al negocio su enlace o código QR de incorporación.')
  }

  if (!businessId) {
    return (
      <section className="mx-auto max-w-xl px-5 py-14 sm:px-8">
        <PageHeader
          eyebrow="Afiliación"
          title="Únete al programa de un negocio"
          description="Escanea el código QR del negocio o abre el enlace de incorporación que te compartieron. También puedes pegar el enlace aquí."
        />
        {error ? <div className="mt-6"><Alert tone="error">{error}</Alert></div> : null}
        <form className="mt-6 space-y-4" onSubmit={handleOpenPastedLink}>
          <FormField label="Enlace o identificador del negocio">
            <input
              className={inputClassName}
              type="text"
              placeholder="https://…/unirse/…"
              value={pastedLink}
              onChange={(event) => setPastedLink(event.target.value)}
            />
          </FormField>
          <button className={primaryButtonClassName} type="submit">
            Continuar
          </button>
        </form>
        <p className="mt-6 text-sm leading-6 text-slate-600">
          El código manual de seis dígitos solo funciona junto con el enlace del negocio para mantener el
          aislamiento entre negocios.
        </p>
      </section>
    )
  }

  if (loading || !sessionReady) {
    return (
      <section className="mx-auto max-w-xl px-5 py-14 sm:px-8">
        <LoadingMessage>Preparando tu sesión de invitado…</LoadingMessage>
      </section>
    )
  }

  if (!session) {
    return (
      <section className="mx-auto max-w-xl px-5 py-14 sm:px-8">
        <PageHeader eyebrow="Afiliación" title="No pudimos iniciar tu sesión" />
        <div className="mt-6">
          <Alert tone="error">{error ?? 'El acceso de invitados no está disponible en este momento.'}</Alert>
        </div>
        <button className={`${primaryButtonClassName} mt-6`} type="button" onClick={() => window.location.reload()}>
          Reintentar
        </button>
      </section>
    )
  }

  if (result?.ok) {
    return (
      <section className="mx-auto max-w-xl space-y-6 px-5 py-14 sm:px-8">
        <PageHeader
          eyebrow="Afiliación confirmada"
          title={businessName ? `Ya eres cliente de ${businessName}` : 'Tu afiliación quedó registrada'}
          description="Tu identidad es única y no compartimos tus datos con otros negocios."
        />

        {session?.user.is_anonymous ? (
          <div className="space-y-4 rounded-2xl border border-amber-200 bg-amber-50 p-6">
            <h2 className="text-lg font-bold text-amber-950">Vincula un correo (opcional)</h2>
            <p className="text-sm leading-6 text-amber-900">
              Si eliminas la sesión de este dispositivo o borras los datos del navegador, perderás esta
              identidad y tus beneficios. Vincular un correo no habilita todavía la recuperación en otro
              dispositivo; esa función se entregará en EV-04.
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

        <div className="flex flex-wrap gap-3">
          <Link className={primaryButtonClassName} to="/cuenta">
            Ver mi cuenta
          </Link>
          <Link className={secondaryButtonClassName} to="/">
            Volver al inicio
          </Link>
        </div>
      </section>
    )
  }

  return (
    <section className="mx-auto max-w-xl px-5 py-14 sm:px-8">
      <PageHeader
        eyebrow="Afiliación"
        title="Ingresa tu código"
        description="Escribe el código manual de seis dígitos que te mostró el negocio."
      />

      {error ? <div className="mt-6"><Alert tone="error">{error}</Alert></div> : null}

      {qrToken ? (
        <div className="mt-6">
          <Alert tone="info">
            Estamos validando el enlace de incorporación. Si no se completa, puedes usar el código manual.
          </Alert>
        </div>
      ) : null}

      <form className="mt-6 space-y-5" onSubmit={handleManualSubmit}>
        <FormField label="Código de seis dígitos">
          <input
            className={`${inputClassName} text-center font-mono text-3xl tracking-[0.4em]`}
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            required
            value={manualCode}
            onChange={(event) => setManualCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
          />
        </FormField>

        <button className={primaryButtonClassName} type="submit" disabled={joining || manualCode.length !== 6}>
          {joining ? 'Validando…' : 'Unirme'}
        </button>
      </form>
    </section>
  )
}
