import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router'

import { AccessHeading } from '../../components/AccessHeading'
import { Icon } from '../../components/Icon'
import { Alert, FormField, LoadingMessage, inputClassName, primaryButtonClassName, secondaryButtonClassName } from '../../components/ui'
import { isDefinitiveInputError, recoverBusinessRegistration, registerBusiness } from '../../integrations/supabase/rpc'
import type { BusinessRegistrationResult } from '../../integrations/supabase/types'
import { useSession } from '../auth/session'

export function RegisterBusinessPage() {
  const { session, loading } = useSession()
  return <BusinessRegistration key={session?.user.id ?? 'visitor'} session={session} loading={loading} />
}

function BusinessRegistration({ session, loading }: ReturnType<typeof useSession>) {
  const storageKey = 'fideliza.registration.' + (session?.user.id ?? 'visitor')
  const requestKey = useRef<string | null>(null)
  const busy = useRef(false)
  const [name, setName] = useState('')
  const [ruc, setRuc] = useState('')
  const [address, setAddress] = useState('')
  const [district, setDistrict] = useState('')
  const [result, setResult] = useState<BusinessRegistrationResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [recovery, setRecovery] = useState<'checking' | 'none' | 'pending' | 'failed'>('checking')

  useEffect(() => {
    if (loading || !session || session.user.is_anonymous) return
    let active = true
    async function recover() {
      try {
        const key = localStorage.getItem(storageKey)
        if (!key) { if (active) setRecovery('none'); return }
        const existing = await recoverBusinessRegistration(key)
        if (!active) return
        requestKey.current = key
        if (existing) { setResult(existing); localStorage.removeItem(storageKey); setRecovery('none') }
        else setRecovery('pending')
      } catch { if (active) setRecovery('failed') }
    }
    void recover()
    return () => { active = false }
  }, [loading, session, storageKey])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy.current || recovery === 'checking' || recovery === 'failed' || !session || session.user.is_anonymous) return
    busy.current = true
    setSubmitting(true)
    setError(null)

    try {
      if (!requestKey.current) {
        requestKey.current = localStorage.getItem(storageKey) ?? crypto.randomUUID()
        localStorage.setItem(storageKey, requestKey.current)
      }
      const registration = await registerBusiness({
        businessName: name,
        businessRuc: ruc.trim() ? ruc.trim() : null,
        businessAddress: address,
        businessDistrict: district,
        initialBranchName: 'Principal',
        requestKey: requestKey.current,
      })
      setResult(registration)
      localStorage.removeItem(storageKey)
      requestKey.current = null
    } catch (registrationError) {
      // Keep the key on uncertain results, including a prior in-flight request.
      if (isDefinitiveInputError(registrationError) && recovery === 'none') {
        // A rejected first request did not commit; keep the same key for correction.
        setRecovery('pending')
      }
      setError(registrationError instanceof Error ? registrationError.message : 'No pudimos registrar el negocio.')
    } finally {
      busy.current = false
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <section className="mx-auto max-w-md px-[18px] py-5 sm:py-8">
        <LoadingMessage />
      </section>
    )
  }

  if (!session) {
    return (
      <section className="mx-auto max-w-md space-y-3 px-[18px] py-5 sm:py-8">
        <AccessHeading eyebrow="Negocio" title="Inicia sesión para registrar tu negocio" />
        <Link className={`${primaryButtonClassName} mt-6`} to="/ingresar">
          Ingresar
        </Link>
      </section>
    )
  }

  if (session.user.is_anonymous) {
    return (
      <section className="mx-auto max-w-md space-y-3 px-[18px] py-5 sm:py-8">
        <AccessHeading eyebrow="Negocio" title="Se requiere una cuenta permanente" />
        <Alert tone="warning">
          Las cuentas invitadas solo pueden afiliarse a negocios. Para registrar un negocio necesitas una
          cuenta con correo confirmado.
        </Alert>
      </section>
    )
  }

  if (result) {
    return (
      <section className="mx-auto max-w-md space-y-3 px-[18px] py-5 sm:py-8">
        <AccessHeading eyebrow="Tu negocio · 1 de 2" title={result.idempotent_replay ? 'Encontramos tu solicitud anterior' : '¡Negocio registrado!'} />
        <div className="mx-auto grid size-20 place-items-center rounded-full bg-fidelia-mint text-fidelia-brand"><Icon name="check" className="size-11" /></div>
        <Alert tone="success">
          {result.idempotent_replay ? 'No se creó otro negocio. Revisa los datos y el estado de la solicitud recuperada en tu panel.' : 'Un administrador revisará tu solicitud. Puedes preparar tu tarjeta mientras esperas.'}
        </Alert>
        {result.possible_duplicate_count > 0 ? (
          <Alert tone="warning">
            Detectamos {result.possible_duplicate_count} negocio(s) con nombre, dirección y distrito similares.
            La revisión manual confirmará que no se trate de un duplicado. Un negocio legítimo no será
            bloqueado automáticamente.
          </Alert>
        ) : null}
        <div className="grid gap-2">
          <Link className={primaryButtonClassName+' w-full'} to={`/panel/${result.business_id}?vista=gestion&seccion=programa`}>
            Continuar a mi tarjeta
          </Link>
          <Link className={secondaryButtonClassName} to="/cuenta">
            Ir a mi cuenta
          </Link>
        </div>
      </section>
    )
  }

  return (
    <section className="mx-auto max-w-md px-[18px] py-5 sm:py-8">
      <AccessHeading
        eyebrow="Tu negocio · 1 de 2"
        title="Registra tu negocio"
        description="Lo esencial para identificar tu establecimiento."
      />

      {recovery === 'checking' && <LoadingMessage>Comprobando solicitudes anteriores…</LoadingMessage>}
      {recovery === 'failed' && <Alert tone="error">No pudimos comprobar tu solicitud anterior. Recarga la página antes de intentar registrar otro negocio.</Alert>}
      {recovery === 'pending' && <Alert tone="warning">Hay un intento anterior sin confirmar. Completa los datos y reintenta; si ya se registró, recuperaremos ese negocio en lugar de duplicarlo.</Alert>}
      <form className="mt-4 space-y-3" onSubmit={handleSubmit}>
        {error ? <Alert tone="error">{error}</Alert> : null}

        <FormField label="Nombre del negocio">
          <input
            className={inputClassName}
            type="text"
            required
            minLength={2}
            maxLength={120}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </FormField>

        <FormField label="Dirección">
          <input
            className={inputClassName}
            type="text"
            required
            minLength={5}
            maxLength={200}
            value={address}
            onChange={(event) => setAddress(event.target.value)}
          />
        </FormField>

        <FormField label="Distrito">
          <input
            className={inputClassName}
            type="text"
            required
            minLength={2}
            maxLength={100}
            value={district}
            onChange={(event) => setDistrict(event.target.value)}
          />
        </FormField>

        <FormField label="RUC (opcional)" hint="Once dígitos. Si ya está registrado, la solicitud será rechazada.">
          <input
            className={inputClassName}
            type="text"
            inputMode="numeric"
            pattern="[0-9]{11}"
            maxLength={11}
            value={ruc}
            onChange={(event) => setRuc(event.target.value.replace(/\D/g, ''))}
          />
        </FormField>


        <button className={primaryButtonClassName+' w-full'} type="submit" disabled={submitting || recovery === 'checking' || recovery === 'failed'}>
          {submitting ? 'Registrando…' : 'Continuar'}
        </button>
        <p className="rounded-xl bg-fidelia-mint/50 p-3 text-xs leading-relaxed text-fidelia-muted">Al continuar se registrará tu solicitud. Podrás preparar tu tarjeta mientras se revisa el negocio.</p>
        <Link className={secondaryButtonClassName+' w-full'} to="/panel">Volver a mis negocios</Link>
      </form>
    </section>
  )
}
