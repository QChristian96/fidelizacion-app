import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'

import { CustomerQrScanner } from '../business/CustomerQrScanner'
import { AccessHeading } from '../../components/AccessHeading'
import { Icon } from '../../components/Icon'
import { Alert, FormField, LoadingMessage, inputClassName, primaryButtonClassName, secondaryButtonClassName } from '../../components/ui'
import { supabase } from '../../integrations/supabase/client'
import { joinBusinessByManualCode, joinBusinessByQrToken } from '../../integrations/supabase/rpc'
import type { JoinResult } from '../../integrations/supabase/types'
import { describeAuthError, useSession } from '../auth/session'

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Only accept real invitation links from this application in the camera.
function parseInvitationQr(value: string): string | null {
  try {
    const url = new URL(value)
    if (url.origin !== window.location.origin || url.username || url.password) return null
    const match = /^\/unirse\/([^/]+)$/.exec(url.pathname)
    const token = url.searchParams.get('qr')
    if (!match || !uuidPattern.test(match[1]) || !token || !/^[0-9a-f]{64}$/.test(token) || url.searchParams.getAll('qr').length !== 1) return null
    return '/unirse/' + match[1] + '?qr=' + token
  } catch { return null }
}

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
  const [scanning, setScanning] = useState(searchParams.get('camara') === '1')
  const [alternate, setAlternate] = useState(false)
  const onInvitationRead = useCallback((path: string) => navigate(path, { replace: true }), [navigate])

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

  const back = <Link to="/tarjetas" className={secondaryButtonClassName+' w-full'}>Volver a mis tarjetas</Link>
  const shell = 'mx-auto w-full max-w-lg space-y-4 px-4 py-5 sm:py-8'

  if (!businessId) {
    return <section className={shell}>
      <AccessHeading eyebrow="Afiliación" title="Obtén tu tarjeta" description="Escanea el QR del negocio o abre el enlace que te compartieron." />
      {scanning ? <div className="rounded-2xl border border-fidelia-line bg-white p-3">
        <CustomerQrScanner invitation parse={parseInvitationQr} onRead={onInvitationRead} onClose={() => { setScanning(false); setAlternate(true) }} />
      </div> : <div className="space-y-3 rounded-2xl border border-fidelia-line bg-white p-4 text-center">
        <Icon name="qr" className="mx-auto size-12 text-fidelia-brand"/>
        <p className="text-sm text-fidelia-muted">Apunta la cámara al QR de invitación del negocio.</p>
        <button type="button" className={primaryButtonClassName+' w-full gap-2'} onClick={() => { setError(null); setScanning(true); setAlternate(false) }}><Icon name="qr"/>Escanear QR</button>
        <button type="button" className={secondaryButtonClassName+' w-full'} onClick={() => setAlternate(!alternate)} aria-expanded={alternate}>Tengo un enlace o código</button>
      </div>}
      {error && <Alert tone="error">{error}</Alert>}
      {!scanning && alternate && <form className="space-y-3 rounded-2xl border border-fidelia-line bg-white p-3" onSubmit={handleOpenPastedLink}>
        <p className="text-sm text-fidelia-muted">Abre directamente el enlace que te compartió el negocio. Si tienes un código de seis dígitos, necesitas también su enlace para identificarlo.</p>
        <FormField label="Enlace del negocio" hint="Pega el enlace solo si no puedes abrirlo directamente.">
          <input className={inputClassName} type="text" placeholder="https://…/unirse/…" value={pastedLink} onChange={event => setPastedLink(event.target.value)} required />
        </FormField>
        <button className={primaryButtonClassName+' w-full'} type="submit">Continuar</button>
      </form>}
      <p className="text-sm text-fidelia-muted">También puedes escanear con la cámara normal de tu celular.</p>
      {back}
    </section>
  }

  if (loading || !sessionReady) {
    return <section className={shell}>
      <AccessHeading eyebrow="Afiliación" title="Preparando tu tarjeta" />
      <LoadingMessage>Preparando tu acceso…</LoadingMessage>
    </section>
  }

  if (!session) {
    return <section className={shell}>
      <AccessHeading eyebrow="Afiliación" title="No pudimos iniciar tu sesión" />
      <Alert tone="error">{error ?? 'El acceso de invitados no está disponible en este momento.'}</Alert>
      <button className={primaryButtonClassName+' w-full'} type="button" onClick={() => window.location.reload()}>Reintentar</button>
      {back}
    </section>
  }

  return <section className={shell}>
    <AccessHeading eyebrow="Afiliación" title={qrToken && joining ? 'Preparando tu tarjeta' : 'Ingresa tu código'} description={qrToken && joining ? 'Estamos validando la invitación del negocio.' : 'Escribe los seis dígitos del código de invitación que te entregó el negocio.'} />
    {error && <Alert tone="error">{error}</Alert>}
    {qrToken && joining ? <div className="space-y-3 rounded-2xl border border-fidelia-line bg-white p-5 text-center">
      <Icon name="qr" className="mx-auto size-12 text-fidelia-brand"/>
      <LoadingMessage>Validando invitación…</LoadingMessage>
      <p className="text-sm text-fidelia-muted">Si no se completa, podrás usar el código manual.</p>
    </div> : <form className="space-y-3 rounded-2xl border border-fidelia-line bg-white p-4" onSubmit={handleManualSubmit}>
      <FormField label="Código de invitación">
        <input className={inputClassName+' text-center font-mono text-3xl tracking-[0.3em]'} type="text" inputMode="numeric" autoComplete="one-time-code" required disabled={joining} value={manualCode} onChange={event => setManualCode(event.target.value.replace(/\D/g, '').slice(0, 6))}/>
      </FormField>
      <button className={primaryButtonClassName+' w-full'} type="submit" disabled={joining || manualCode.length !== 6}>{joining ? 'Validando…' : 'Obtener mi tarjeta gratis'}</button>
    </form>}
    <p className="text-sm text-fidelia-muted">No necesitas proporcionar datos personales para obtener tu tarjeta.</p>
    {!joining && back}
  </section>
}
