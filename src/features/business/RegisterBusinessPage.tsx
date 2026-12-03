import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router'

import { Alert, FormField, LoadingMessage, PageHeader, inputClassName, primaryButtonClassName, secondaryButtonClassName } from '../../components/ui'
import { registerBusiness } from '../../integrations/supabase/rpc'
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

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy.current || !session || session.user.is_anonymous) return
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
    } catch (registrationError) {
      setError(registrationError instanceof Error ? registrationError.message : 'No pudimos registrar el negocio.')
    } finally {
      busy.current = false
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <section className="mx-auto max-w-2xl px-5 py-14 sm:px-8">
        <LoadingMessage />
      </section>
    )
  }

  if (!session) {
    return (
      <section className="mx-auto max-w-xl px-5 py-14 sm:px-8">
        <PageHeader eyebrow="Negocio" title="Inicia sesión para registrar tu negocio" />
        <Link className={`${primaryButtonClassName} mt-6`} to="/ingresar">
          Ingresar
        </Link>
      </section>
    )
  }

  if (session.user.is_anonymous) {
    return (
      <section className="mx-auto max-w-xl px-5 py-14 sm:px-8">
        <PageHeader eyebrow="Negocio" title="Se requiere una cuenta permanente" />
        <Alert tone="warning">
          Las cuentas invitadas solo pueden afiliarse a negocios. Para registrar un negocio necesitas una
          cuenta con correo confirmado.
        </Alert>
      </section>
    )
  }

  if (result) {
    return (
      <section className="mx-auto max-w-2xl space-y-6 px-5 py-14 sm:px-8">
        <PageHeader eyebrow="Solicitud enviada" title="Tu negocio quedó pendiente de revisión" />
        <Alert tone="success">
          Un administrador de plataforma revisará la solicitud. Mientras tanto puedes completar la
          configuración de tu tarjeta. La incorporación de clientes se habilitará tras la aprobación.
        </Alert>
        {result.possible_duplicate_count > 0 ? (
          <Alert tone="warning">
            Detectamos {result.possible_duplicate_count} negocio(s) con nombre, dirección y distrito similares.
            La revisión manual confirmará que no se trate de un duplicado. Un negocio legítimo no será
            bloqueado automáticamente.
          </Alert>
        ) : null}
        <div className="flex flex-wrap gap-3">
          <Link className={primaryButtonClassName} to={`/panel/${result.business_id}`}>
            Preparar mi tarjeta
          </Link>
          <Link className={secondaryButtonClassName} to="/cuenta">
            Ir a mi cuenta
          </Link>
        </div>
      </section>
    )
  }

  return (
    <section className="mx-auto max-w-2xl px-5 py-14 sm:px-8">
      <PageHeader
        eyebrow="Negocio"
        title="Registra tu negocio"
        description="Cuéntanos dónde atiendes. Revisaremos tu solicitud antes de habilitar la incorporación de clientes."
      />

      <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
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

        <button className={primaryButtonClassName} type="submit" disabled={submitting}>
          {submitting ? 'Enviando solicitud…' : 'Enviar solicitud'}
        </button>
      </form>
    </section>
  )
}
