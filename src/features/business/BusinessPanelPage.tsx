import QRCode from 'qrcode'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useParams } from 'react-router'

import {
  Alert,
  FormField,
  LoadingMessage,
  PageHeader,
  StatusBadge,
  inputClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from '../../components/ui'
import {
  activateStampProgram,
  configureStampProgram,
  getBusinessSetup,
  getMyContext,
  regenerateBusinessJoinCode,
  resubmitBusiness,
} from '../../integrations/supabase/rpc'
import type {
  BusinessSetup,
  JoinCodeResult,
  MyContext,
  ProgramConfigurationResult,
} from '../../integrations/supabase/types'
import { useSession } from '../auth/session'

export function BusinessPanelPage() {
  const { businessId } = useParams()
  const { session, loading } = useSession()
  const [context, setContext] = useState<MyContext | null>(null)
  const [contextError, setContextError] = useState<string | null>(null)

  useEffect(() => {
    if (!session) {
      return
    }

    let active = true
    getMyContext()
      .then((value) => {
        if (active) {
          setContext(value)
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setContextError(error instanceof Error ? error.message : 'No pudimos cargar tus negocios.')
        }
      })

    return () => {
      active = false
    }
  }, [session])

  if (loading) {
    return (
      <section className="mx-auto max-w-5xl px-5 py-14 sm:px-8">
        <LoadingMessage />
      </section>
    )
  }

  if (!session) {
    return (
      <section className="mx-auto max-w-xl px-5 py-14 sm:px-8">
        <PageHeader eyebrow="Panel" title="Inicia sesión para gestionar tu negocio" />
        <div className="mt-6 flex flex-wrap gap-3">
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

  if (session.user.is_anonymous) {
    return (
      <section className="mx-auto max-w-xl px-5 py-14 sm:px-8">
        <PageHeader eyebrow="Panel" title="Se requiere una cuenta permanente" />
        <Alert tone="warning">
          Las cuentas invitadas solo pueden afiliarse. Ingresa con una cuenta permanente para administrar
          un negocio.
        </Alert>
      </section>
    )
  }

  if (!businessId) {
    return <BusinessPicker context={context} error={contextError} />
  }

  return <BusinessDashboard businessId={businessId} />
}

function BusinessPicker({ context, error }: { context: MyContext | null; error: string | null }) {
  return (
    <section className="mx-auto max-w-3xl space-y-6 px-5 py-14 sm:px-8">
      <PageHeader
        eyebrow="Panel"
        title="Tus negocios"
        description="Selecciona un negocio para revisar su estado, configurar el programa de sellos y generar el código de incorporación."
      />

      {error ? <Alert tone="error">{error}</Alert> : null}
      {!context && !error ? <LoadingMessage /> : null}

      {context && context.memberships.length === 0 ? (
        <Alert tone="info">
          Todavía no administras ningún negocio.{' '}
          <Link className="font-bold underline underline-offset-4" to="/negocios/nuevo">
            Registra el primero
          </Link>
          .
        </Alert>
      ) : null}

      {context && context.memberships.length > 0 ? (
        <ul className="space-y-3">
          {context.memberships.map((membership) => (
            <li key={membership.business_id}>
              <Link
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-colors hover:border-teal-300"
                to={`/panel/${membership.business_id}`}
              >
                <span>
                  <span className="block font-bold">{membership.business_name}</span>
                  <span className="mt-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {membership.roles.join(', ')}
                  </span>
                </span>
                <StatusBadge status={membership.business_status} />
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      <Link className={primaryButtonClassName} to="/negocios/nuevo">
        Registrar otro negocio
      </Link>
    </section>
  )
}

function BusinessDashboard({ businessId }: { businessId: string }) {
  const [setup, setSetup] = useState<BusinessSetup | null>(null)
  const [error, setError] = useState<string | null>(null)

  const loadSetup = useCallback(async () => {
    try {
      const value = await getBusinessSetup(businessId)
      setSetup(value)
      setError(null)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'No pudimos cargar el negocio.')
    }
  }, [businessId])

  useEffect(() => {
    let active = true

    getBusinessSetup(businessId)
      .then((value) => {
        if (active) {
          setSetup(value)
          setError(null)
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : 'No pudimos cargar el negocio.')
        }
      })

    return () => {
      active = false
    }
  }, [businessId])

  if (error) {
    return (
      <section className="mx-auto max-w-3xl space-y-4 px-5 py-14 sm:px-8">
        <PageHeader eyebrow="Panel" title="No disponible" />
        <Alert tone="error">{error}</Alert>
        <Link className={secondaryButtonClassName} to="/panel">
          Volver a mis negocios
        </Link>
      </section>
    )
  }

  if (!setup) {
    return (
      <section className="mx-auto max-w-5xl px-5 py-14 sm:px-8">
        <LoadingMessage />
      </section>
    )
  }

  return (
    <section className="mx-auto max-w-5xl space-y-8 px-5 py-14 sm:px-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageHeader eyebrow="Panel del negocio" title={setup.business.name} description={`${setup.business.address} · ${setup.business.district}`} />
        <StatusBadge status={setup.business.status} />
      </div>

      {setup.business.ruc ? (
        <p className="text-sm text-slate-600">RUC: <span className="font-semibold text-slate-900">{setup.business.ruc}</span></p>
      ) : (
        <p className="text-sm text-slate-600">RUC no registrado.</p>
      )}

      {setup.business.status === 'PENDING' ? (
        <Alert tone="info">
          La solicitud está pendiente de revisión manual. Podrás configurar el programa cuando el negocio sea
          aprobado.
        </Alert>
      ) : null}

      {setup.business.status === 'REJECTED' ? (
        <ResubmitForm business={setup.business} onDone={loadSetup} />
      ) : null}

      {setup.business.status === 'SUSPENDED' || setup.business.status === 'CLOSED' ? (
        <Alert tone="warning">
          El negocio está {setup.business.status === 'SUSPENDED' ? 'suspendido' : 'cerrado'}. No se pueden
          generar códigos ni afiliaciones nuevas.
        </Alert>
      ) : null}

      {setup.business.status === 'ACTIVE' ? (
        <>
          <ProgramSection setup={setup} onSaved={loadSetup} />
          <JoinCodeSection businessId={businessId} programActive={setup.program?.status === 'ACTIVE'} />
        </>
      ) : null}

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold">Sucursales</h2>
        <ul className="mt-4 space-y-2">
          {setup.branches.map((branch) => (
            <li key={branch.id} className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3">
              <span className="font-semibold">{branch.name}</span>
              <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                {branch.is_active ? 'Activa' : 'Inactiva'}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

function ResubmitForm({
  business,
  onDone,
}: {
  business: BusinessSetup['business']
  onDone: () => Promise<void>
}) {
  const requestKey = useRef(crypto.randomUUID())
  const [name, setName] = useState(business.name)
  const [ruc, setRuc] = useState(business.ruc ?? '')
  const [address, setAddress] = useState(business.address)
  const [district, setDistrict] = useState(business.district)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    setError(null)
    setMessage(null)

    try {
      await resubmitBusiness({
        businessId: business.id,
        businessName: name,
        businessRuc: ruc.trim() ? ruc.trim() : null,
        businessAddress: address,
        businessDistrict: district,
        initialBranchName: business.name,
        requestKey: requestKey.current,
      })
      setMessage('Solicitud reenviada. Quedó pendiente de revisión manual.')
      await onDone()
    } catch (resubmitError) {
      setError(resubmitError instanceof Error ? resubmitError.message : 'No pudimos reenviar la solicitud.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="rounded-2xl border border-red-200 bg-white p-6 shadow-sm">
      <h2 className="text-lg font-bold text-red-900">Solicitud rechazada</h2>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        Corrige los datos y reenvía la solicitud. Un administrador la revisará nuevamente.
      </p>
      <form className="mt-5 grid gap-4 sm:grid-cols-2" onSubmit={handleSubmit}>
        {error ? <div className="sm:col-span-2"><Alert tone="error">{error}</Alert></div> : null}
        {message ? <div className="sm:col-span-2"><Alert tone="success">{message}</Alert></div> : null}
        <FormField label="Nombre del negocio">
          <input className={inputClassName} required minLength={2} value={name} onChange={(event) => setName(event.target.value)} />
        </FormField>
        <FormField label="RUC (opcional)">
          <input
            className={inputClassName}
            inputMode="numeric"
            maxLength={11}
            value={ruc}
            onChange={(event) => setRuc(event.target.value.replace(/\D/g, ''))}
          />
        </FormField>
        <FormField label="Dirección">
          <input className={inputClassName} required minLength={5} value={address} onChange={(event) => setAddress(event.target.value)} />
        </FormField>
        <FormField label="Distrito">
          <input className={inputClassName} required minLength={2} value={district} onChange={(event) => setDistrict(event.target.value)} />
        </FormField>
        <div className="sm:col-span-2">
          <button className={primaryButtonClassName} type="submit" disabled={submitting}>
            {submitting ? 'Reenviando…' : 'Reenviar solicitud'}
          </button>
        </div>
      </form>
    </div>
  )
}

function ProgramSection({ setup, onSaved }: { setup: BusinessSetup; onSaved: () => Promise<void> }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="text-lg font-bold">Programa de sellos</h2>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        La modalidad y las reglas de acumulación se bloquean desde la primera afiliación. Después solo podrás
        editar el nombre y gestionar recompensas.
      </p>
      <ProgramForm
        key={`${setup.program?.id ?? 'nuevo'}-${setup.program?.version ?? 0}`}
        setup={setup}
        onSaved={onSaved}
      />
    </div>
  )
}

function ProgramForm({ setup, onSaved }: { setup: BusinessSetup; onSaved: () => Promise<void> }) {
  const program = setup.program
  const [name, setName] = useState(program?.name ?? `${setup.business.name} · Sellos`)
  const [minimum, setMinimum] = useState(
    program?.minimum_purchase_amount === null || program?.minimum_purchase_amount === undefined
      ? ''
      : String(program.minimum_purchase_amount),
  )
  const [allowVisit, setAllowVisit] = useState(program?.allow_visit_without_purchase ?? false)
  const [result, setResult] = useState<ProgramConfigurationResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [activating, setActivating] = useState(false)

  const rulesLocked = program?.rules_locked === true

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setMessage(null)

    const normalizedMinimum = minimum.trim()
    const minimumAmount = normalizedMinimum === '' ? null : Number(normalizedMinimum)

    if (minimumAmount !== null && (!Number.isFinite(minimumAmount) || minimumAmount < 0)) {
      setError('El monto mínimo debe ser un número mayor o igual a cero.')
      return
    }

    setSubmitting(true)

    try {
      const configured = await configureStampProgram(setup.business.id, name, minimumAmount, allowVisit)
      setResult(configured)
      setMessage('Configuración guardada.')
      await onSaved()
    } catch (configureError) {
      setError(configureError instanceof Error ? configureError.message : 'No pudimos guardar la configuración.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleActivate() {
    setError(null)
    setMessage(null)
    setActivating(true)

    try {
      await activateStampProgram(setup.business.id)
      setMessage('Programa activado. Ya puedes generar el código de incorporación.')
      await onSaved()
    } catch (activationError) {
      setError(activationError instanceof Error ? activationError.message : 'No pudimos activar el programa.')
    } finally {
      setActivating(false)
    }
  }

  return (
    <form className="mt-5 space-y-4" onSubmit={handleSubmit}>
      {error ? <Alert tone="error">{error}</Alert> : null}
      {message ? <Alert tone="success">{message}</Alert> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Nombre del programa">
          <input
            className={inputClassName}
            required
            minLength={2}
            maxLength={120}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </FormField>

        <FormField
          label="Compra mínima (PEN)"
          hint={rulesLocked ? 'Bloqueada desde la primera afiliación.' : 'Vacío significa sin mínimo.'}
        >
          <input
            className={inputClassName}
            type="number"
            min="0"
            step="0.01"
            disabled={rulesLocked}
            value={minimum}
            onChange={(event) => setMinimum(event.target.value)}
          />
        </FormField>
      </div>

      <label className="flex items-start gap-3 rounded-xl border border-slate-200 px-4 py-3">
        <input
          className="mt-1 size-4 accent-teal-700"
          type="checkbox"
          checked={allowVisit}
          disabled={rulesLocked}
          onChange={(event) => setAllowVisit(event.target.checked)}
        />
        <span className="text-sm leading-6 text-slate-700">
          Permitir acumulación por visita sin compra.
          {rulesLocked ? ' Regla bloqueada desde la primera afiliación.' : ''}
        </span>
      </label>

      <div className="flex flex-wrap items-center gap-3">
        <button className={primaryButtonClassName} type="submit" disabled={submitting}>
          {submitting ? 'Guardando…' : 'Guardar configuración'}
        </button>

        {program?.status === 'DRAFT' ? (
          <button className={secondaryButtonClassName} type="button" disabled={activating} onClick={handleActivate}>
            {activating ? 'Activando…' : 'Activar programa'}
          </button>
        ) : null}

        {program?.status === 'ACTIVE' || result?.status === 'ACTIVE' ? (
          <span className="text-sm font-bold text-emerald-700">Programa activo</span>
        ) : null}

        {program?.status === 'DRAFT' ? (
          <span className="text-sm font-bold text-sky-700">Borrador · versión {program.version}</span>
        ) : null}
      </div>
    </form>
  )
}

function JoinCodeSection({ businessId, programActive }: { businessId: string; programActive: boolean }) {
  const [code, setCode] = useState<JoinCodeResult | null>(null)
  const [qrState, setQrState] = useState<{ url: string; dataUrl: string | null } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [generating, setGenerating] = useState(false)

  const joinUrl = code
    ? `${window.location.origin}/unirse/${businessId}?qr=${encodeURIComponent(code.qr_token)}`
    : null
  const qrDataUrl = joinUrl && qrState?.url === joinUrl ? qrState.dataUrl : null

  useEffect(() => {
    if (!joinUrl) {
      return
    }

    let active = true
    QRCode.toDataURL(joinUrl, { margin: 1, width: 320, errorCorrectionLevel: 'M' })
      .then((value) => {
        if (active) {
          setQrState({ url: joinUrl, dataUrl: value })
        }
      })
      .catch(() => {
        if (active) {
          setQrState({ url: joinUrl, dataUrl: null })
        }
      })

    return () => {
      active = false
    }
  }, [joinUrl])

  async function handleGenerate() {
    setGenerating(true)
    setError(null)
    setMessage(null)

    try {
      const generated = await regenerateBusinessJoinCode(businessId)
      setCode(generated)
      setMessage('Código generado. El código anterior quedó revocado.')
    } catch (generationError) {
      setError(generationError instanceof Error ? generationError.message : 'No pudimos generar el código.')
    } finally {
      setGenerating(false)
    }
  }

  async function copyText(value: string) {
    try {
      await navigator.clipboard.writeText(value)
      setMessage('Copiado al portapapeles.')
    } catch {
      setMessage('No se pudo copiar automáticamente. Selecciona el texto manualmente.')
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="text-lg font-bold">Incorporación de clientes</h2>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        Genera un código QR y un código manual de seis dígitos. Al regenerarlo, el anterior deja de funcionar.
        Los códigos nunca se guardan en texto plano.
      </p>

      {error ? <div className="mt-4"><Alert tone="error">{error}</Alert></div> : null}
      {message ? <div className="mt-4"><Alert tone="info">{message}</Alert></div> : null}

      <div className="mt-4">
        <button
          className={primaryButtonClassName}
          type="button"
          disabled={!programActive || generating}
          onClick={handleGenerate}
        >
          {generating ? 'Generando…' : code ? 'Regenerar código' : 'Generar código'}
        </button>
        {!programActive ? (
          <p className="mt-2 text-sm text-slate-600">Activa el programa para generar códigos.</p>
        ) : null}
      </div>

      {code ? (
        <div className="mt-6 grid gap-6 sm:grid-cols-[auto_1fr] sm:items-start">
          <div className="rounded-2xl border border-slate-200 p-3">
            {qrDataUrl ? (
              <img src={qrDataUrl} alt="Código QR de incorporación del negocio" width={220} height={220} />
            ) : (
              <LoadingMessage>Generando QR…</LoadingMessage>
            )}
          </div>
          <div className="space-y-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Código manual</p>
              <p className="mt-1 font-mono text-3xl font-bold tracking-[0.3em]">{code.manual_code}</p>
              <button className={`${secondaryButtonClassName} mt-3`} type="button" onClick={() => copyText(code.manual_code)}>
                Copiar código
              </button>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Enlace de incorporación</p>
              <p className="mt-1 break-all rounded-lg bg-slate-100 p-3 font-mono text-xs">{joinUrl}</p>
              <button className={`${secondaryButtonClassName} mt-3`} type="button" onClick={() => copyText(joinUrl ?? '')}>
                Copiar enlace
              </button>
            </div>
            <Alert tone="warning">
              Comparte este código solo con clientes del negocio. Si se filtra, regenéralo. El código manual
              requiere el enlace del negocio para identificar el tenant.
            </Alert>
          </div>
        </div>
      ) : null}
    </div>
  )
}
