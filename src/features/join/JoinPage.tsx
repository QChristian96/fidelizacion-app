import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'

import { Alert, FormField, LoadingMessage, PageHeader, inputClassName, primaryButtonClassName } from '../../components/ui'
import { supabase } from '../../integrations/supabase/client'
import { joinBusinessByManualCode, joinBusinessByQrToken } from '../../integrations/supabase/rpc'
import type { JoinResult } from '../../integrations/supabase/types'
import { describeAuthError, useSession } from '../auth/session'

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function JoinPage() {
  const { businessId } = useParams()
  const [searchParams] = useSearchParams()
  return <JoinFlow key={(businessId ?? '') + ':' + searchParams.toString()} />
}

function JoinFlow() {
  const { businessId } = useParams()
  const [searchParams] = useSearchParams()
  const qrToken = searchParams.get('qr')
  const navigate = useNavigate()
  const { session, loading } = useSession()
  const guestRequested = useRef(false)
  const qrAttempted = useRef(false)
  const [guestStatus, setGuestStatus] = useState<'pending' | 'done'>('pending')
  const [manualCode, setManualCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [joining, setJoining] = useState(false)
  const [pastedLink, setPastedLink] = useState('')

  const joinBusy = useRef(false)
  const completeJoin = useCallback(async (join: () => Promise<JoinResult>) => {
    if (joinBusy.current) return
    joinBusy.current = true
    setJoining(true)
    setError(null)

    try {
      const joinResult = await join()

      if (!joinResult.ok) {
        setError('No pudimos validar el código. Verifica que sea correcto y que el negocio siga activo.')
        return
      }

      if (!joinResult.business_id) throw new Error('No pudimos abrir tu tarjeta.')
      navigate('/tarjetas/' + joinResult.business_id, { replace: true })
    } catch (joinError) {
      setError(joinError instanceof Error ? joinError.message : 'No pudimos completar la afiliación.')
    } finally {
      joinBusy.current = false
      setJoining(false)
    }
  }, [navigate])

  useEffect(() => {
    if (loading || session || !businessId || guestRequested.current) {
      return
    }

    guestRequested.current = true

    supabase.auth
      .signInAnonymously()
      .then(({ error: signInError }) => {
        if (signInError) {
          setError(describeAuthError(signInError.message))
        }
        setGuestStatus('done')
      })
      .catch(() => {
        setError('No pudimos crear una sesión de invitado.')
        setGuestStatus('done')
      })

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
          title="Obtén tu tarjeta digital"
          description="Escanea el QR con la cámara de tu teléfono o abre el enlace que te compartió el negocio. Si ya tienes el enlace, puedes pegarlo aquí."
        />
        {error ? <div className="mt-6"><Alert tone="error">{error}</Alert></div> : null}
        <form className="mt-6 space-y-4" onSubmit={handleOpenPastedLink}>
          <FormField label="Enlace del negocio" hint="Pega el enlace completo que recibiste.">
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
          ¿Te dieron un código de seis dígitos? Primero abre o pega el enlace del negocio. Después podrás ingresar el código para obtener tu tarjeta.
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


  return (
    <section className="mx-auto max-w-xl px-5 py-14 sm:px-8">
      <PageHeader
        eyebrow="Afiliación"
        title="Ingresa tu código"
        description="Escribe el código manual de seis dígitos que te mostró el negocio."
      />

      {error ? <div className="mt-6"><Alert tone="error">{error}</Alert></div> : null}

      {qrToken && joining ? (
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
          {joining ? 'Validando…' : 'Obtener mi tarjeta'}
        </button>
      </form>
    </section>
  )
}
