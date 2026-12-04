import QRCode from 'qrcode'
import { Icon } from '../../components/Icon'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useParams } from 'react-router'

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
  configureInitialCard,
  isDefinitiveInputError,
  getBusinessSetup,
  getMyContext,
  regenerateBusinessJoinCode,
  replenishInitialReward,
  revokeBusinessJoinCode,
  resubmitBusiness,
} from '../../integrations/supabase/rpc'
import type {
  BusinessSetup,
  JoinCodeResult,
  MyContext,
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
    return <BusinessPicker context={context?.user_id === session.user.id ? context : null} error={contextError} />
  }

  if (!context || context.user_id !== session.user.id) return <section className="p-6">{contextError ? <Alert tone="error">{contextError}</Alert> : <LoadingMessage />}</section>
  if (!context.memberships.some(m => m.business_id === businessId && m.roles.includes('OWNER'))) return <section className="p-6"><Alert tone="error">No tienes permiso para gestionar este negocio.</Alert><Link to="/panel">Volver</Link></section>
  return <BusinessDashboard key={session.user.id + ':' + businessId} businessId={businessId} />
}

function BusinessPicker({ context, error }: { context: MyContext | null; error: string | null }) {
  const owned = context?.memberships.filter(m => m.roles.includes('OWNER')) ?? []
  if (context && !error && owned.length === 1 && !context.is_platform_admin) return <Navigate to={'/panel/' + owned[0].business_id} replace />
  return (
    <section className="mx-auto max-w-3xl space-y-6 px-5 py-14 sm:px-8">
      <PageHeader
        eyebrow="Panel"
        title="Tus negocios"
        description="Elige tu negocio para preparar tu tarjeta y consultar su estado."
      />

      {error ? <Alert tone="error">{error}</Alert> : null}
      {!context && !error ? <LoadingMessage /> : null}

      {context && owned.length === 0 ? (
        <Alert tone="info">
          Todavía no administras ningún negocio.{' '}
          <Link className="font-bold underline underline-offset-4" to="/negocios/nuevo">
            Registra el primero
          </Link>
          .
        </Alert>
      ) : null}

      {context && owned.length > 0 ? (
        <ul className="space-y-3">
          {owned.map((membership) => (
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

      {context && <Link className={primaryButtonClassName} to="/negocios/nuevo">{owned.length ? 'Registrar otro negocio' : 'Registrar mi negocio'}</Link>}
      {context?.is_platform_admin && <Link className={secondaryButtonClassName} to="/admin">Revisar solicitudes</Link>}
    </section>
  )
}

function BusinessDashboard({ businessId }: { businessId: string }) {
  const [setup, setSetup] = useState<BusinessSetup | null>(null)
  const [error, setError] = useState<string | null>(null)

  const operation = useRef(false)
  const [operating, setOperating] = useState(false)
  function beginOperation() {
    if (operation.current) return false
    operation.current = true
    setOperating(true)
    return true
  }
  function endOperation() { operation.current = false; setOperating(false) }
  const controls = { operating, beginOperation, endOperation }

  const loadSetup = useCallback(async () => {
    try {
      const value = await getBusinessSetup(businessId)
      setSetup(value)
      setError(null)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'No pudimos cargar el negocio.')
    }
  }, [businessId])

  async function refresh() {
    if (!beginOperation()) return
    try { await loadSetup() } finally { endOperation() }
  }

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
        <button className={primaryButtonClassName} type="button" disabled={operating} onClick={() => void refresh()}>Reintentar</button>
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
    <section className="mx-auto max-w-5xl space-y-3 px-4 py-4 sm:px-8 sm:py-8">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="break-words text-xl font-bold tracking-tight sm:text-3xl">{setup.business.name}</h1>
          <p className="mt-0.5 text-sm text-slate-600">{setup.business.district}</p>
        </div>
        <div className="shrink-0"><StatusBadge status={setup.business.status} /></div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-1">
        <details className="min-w-0 text-sm text-slate-600">
          <summary className="cursor-pointer py-2 font-semibold text-teal-800">Datos del negocio</summary>
          <p className="break-words">{setup.business.address}</p>
          <p>{setup.business.ruc ? 'RUC: ' + setup.business.ruc : 'RUC no registrado'}</p>
          <Link className="inline-flex min-h-11 items-center font-semibold text-teal-800 underline" to="/cuenta">Mis negocios</Link>
        </details>
        <button className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-teal-800 hover:bg-teal-50 disabled:opacity-50" type="button" disabled={operating} onClick={() => void refresh()}><Icon name="refresh" />Actualizar estado</button>
      </div>

      {setup.business.status === 'PENDING' && <div className="flex items-start gap-2 rounded-xl border border-sky-100 bg-sky-50 p-3 text-sm text-sky-900"><Icon name="clock" className="size-5 shrink-0" /><p>Tu negocio está en revisión. Puedes preparar tu tarjeta; aún no puedes incorporar clientes.</p></div>}

      {setup.business.status === 'REJECTED' ? (
        <ResubmitForm business={setup.business} onDone={loadSetup} />
      ) : null}

      {setup.business.status === 'SUSPENDED' || setup.business.status === 'CLOSED' ? (
        <Alert tone="warning">
          El negocio está {setup.business.status === 'SUSPENDED' ? 'suspendido' : 'cerrado'}. No se pueden
          generar códigos ni afiliaciones nuevas.
        </Alert>
      ) : null}

      {['PENDING', 'ACTIVE'].includes(setup.business.status) && (
        <CardPreparation key={JSON.stringify([setup.program, setup.reward])} setup={setup} onSaved={loadSetup} controls={controls} />
      )}
      {['PENDING', 'ACTIVE'].includes(setup.business.status) && setup.reward?.is_active && (
        <div className="grid grid-cols-2 items-start gap-3">
          <InventorySection businessId={businessId} onSaved={loadSetup} controls={controls} />
          {setup.business.status === 'ACTIVE' && setup.program?.status === 'ACTIVE' && setup.branches.some(branch => branch.is_active)
            ? <JoinCodeSection businessId={businessId} token={setup.join_code?.qr_token ?? null} onSaved={loadSetup} controls={controls} />
            : <div className="flex min-h-28 flex-col items-center justify-center gap-1 rounded-2xl border border-slate-200 bg-slate-100 p-3 text-center text-slate-600"><Icon name="qr" className="size-7" /><span className="text-sm font-semibold">Invitar clientes</span><span className="text-xs">Cuando se active tu tarjeta</span></div>}
        </div>
      )}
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
      {business.rejection_reason && <div className="mt-3"><Alert tone="warning">Motivo: {business.rejection_reason}</Alert></div>}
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

type PanelControls = { operating: boolean; beginOperation: () => boolean; endOperation: () => void }

function CardPreparation({ setup, onSaved, controls }: { setup: BusinessSetup; onSaved: () => Promise<void>; controls: PanelControls }) {
  const [editing, setEditing] = useState(!setup.reward)
  const [reward, setReward] = useState(setup.reward?.name ?? '')
  const [goal, setGoal] = useState(String(setup.reward?.cost ?? 10))
  const [stock, setStock] = useState(String(setup.reward?.available_quantity ?? 0))
  const [minimum, setMinimum] = useState(setup.program?.minimum_purchase_amount == null ? '' : String(setup.program.minimum_purchase_amount))
  const [allowVisit, setAllowVisit] = useState(setup.program?.allow_visit_without_purchase ?? false)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const busy = useRef(false)
  const locked = setup.program?.rules_locked === true
  const goalLocked = locked && !!setup.reward
  const disabled = saving || controls.operating
  const ready = setup.business.status === 'ACTIVE' && setup.program?.status === 'ACTIVE' && !!setup.reward?.is_active && setup.branches.some(b => b.is_active)
  const goalNumber = Number(goal)
  const previewCount = Number.isInteger(goalNumber) && goalNumber > 0 ? Math.min(goalNumber, 10) : 0

  function cancel() {
    setReward(setup.reward?.name ?? '')
    setGoal(String(setup.reward?.cost ?? 10))
    setStock(String(setup.reward?.available_quantity ?? 0))
    setMinimum(setup.program?.minimum_purchase_amount == null ? '' : String(setup.program.minimum_purchase_amount))
    setAllowVisit(setup.program?.allow_visit_without_purchase ?? false)
    setError(null)
    setEditing(false)
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy.current) return
    setError(null)
    if (reward.trim().length < 2 || reward.trim().length > 120) { setError('Escribe un nombre de premio de 2 a 120 caracteres.'); return }
    if (!Number.isInteger(goalNumber) || goalNumber <= 0 || goalNumber > 2147483647 || (minimum !== '' && (!Number.isFinite(Number(minimum)) || Number(minimum) < 0))) { setError('Revisa los sellos y la compra mínima.'); return }
    if (!stock.trim() || !Number.isInteger(Number(stock)) || Number(stock) < 0 || Number(stock) > 2147483647) { setError('Ingresa una cantidad entera mayor o igual a cero.'); return }
    if (!controls.beginOperation()) return
    busy.current = true
    setSaving(true)
    try {
      await configureInitialCard(setup.business.id, setup.program?.name ?? (setup.business.name + ' · Sellos').slice(0, 120), minimum === '' ? null : Number(minimum), allowVisit, reward.trim(), goalNumber, Number(stock))
      setEditing(false)
      await onSaved()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pudimos guardar tu tarjeta. Puedes reintentar.')
    } finally { busy.current = false; setSaving(false); controls.endOperation() }
  }

  if (!editing && setup.reward) return (
    <section className="space-y-3 rounded-2xl bg-emerald-900 p-4 text-white sm:p-6">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-semibold text-emerald-100"><Icon name="card" />Tu tarjeta digital</p>
        <button type="button" className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg px-2 text-sm font-semibold hover:bg-emerald-800 focus-visible:outline-2 disabled:opacity-50" disabled={disabled} onClick={() => setEditing(true)}><Icon name="edit" />Editar tarjeta</button>
      </div>
      <h2 className="break-words text-xl font-bold sm:text-2xl">{setup.reward.name}</h2>
      <dl className="grid grid-cols-3 gap-2 rounded-xl bg-emerald-950/40 p-3">
        <div className="min-w-0"><dt className="text-xs text-emerald-100">Sellos</dt><dd className="break-words text-lg font-bold sm:text-2xl">{setup.reward.cost}</dd></div>
        <div className="min-w-0"><dt className="text-xs text-emerald-100">Compra mín.</dt><dd className="break-words text-lg font-bold sm:text-2xl">{setup.program?.minimum_purchase_amount == null ? 'Sin mínimo' : 'S/ ' + setup.program.minimum_purchase_amount}</dd></div>
        <div className="min-w-0"><dt className="text-xs text-emerald-100">Disponibles</dt><dd className="break-words text-lg font-bold sm:text-2xl">{setup.reward.available_quantity}</dd></div>
      </dl>
      <p className="text-xs text-emerald-100">{ready ? 'Tu tarjeta está lista.' : 'Tu tarjeta está preparada; podrás invitar clientes al activarse.'}</p>
      {locked && <p className="flex items-center gap-1.5 text-xs text-emerald-100"><Icon name="lock" className="size-4 shrink-0" />Reglas protegidas por afiliaciones anteriores.</p>}
    </section>
  )

  return (
    <section className="space-y-3 rounded-2xl border border-emerald-100 bg-white p-4 sm:p-6">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold">{setup.reward ? 'Editar tarjeta' : 'Configura tu tarjeta'}</h2>
        {setup.reward && <button type="button" className="inline-flex min-h-11 items-center gap-1 px-2 text-sm font-semibold text-slate-600" disabled={disabled} onClick={cancel}><Icon name="close" />Cancelar</button>}
      </div>
      <div className="space-y-2 rounded-xl bg-emerald-900 p-3 text-white">
        <p className="text-xs font-semibold uppercase tracking-wide text-emerald-100">Vista previa</p>
        <p className="break-words text-lg font-bold">{reward.trim() || 'Tu premio'}</p>
        <p className="text-sm text-emerald-100">{previewCount ? 'Completa ' + goalNumber + ' sellos y gana' : 'Define tu meta de sellos'}</p>
        <div className="flex flex-wrap items-center gap-1.5" aria-hidden="true">{Array.from({ length: previewCount }, (_, i) => <span key={i} className="grid size-7 place-items-center rounded-full border border-emerald-400 text-emerald-100">{i === goalNumber - 1 ? <Icon name="gift" className="size-4" /> : <span className="size-2 rounded-full border border-emerald-300" />}</span>)}{goalNumber > 10 && previewCount > 0 && <span className="text-xs">+{goalNumber - 10}</span>}</div>
        <p className="text-xs text-emerald-100">Ejemplo visual, sin saldo real.</p>
      </div>
      {locked && <Alert><span className="flex items-start gap-2"><Icon name="lock" className="size-5 shrink-0" />{goalLocked ? 'Los sellos y las condiciones de compra están protegidos por afiliaciones anteriores. Puedes editar el premio y reponer stock.' : 'Las condiciones de compra están protegidas. Puedes configurar tu primer premio.'}</span></Alert>}
      {error && <Alert tone="error">{error}</Alert>}
      <form className="space-y-3" onSubmit={save}>
        <fieldset disabled={disabled} className="min-w-0 space-y-3">
          <FormField label="¿Qué vas a regalar?"><input className={inputClassName} required minLength={2} maxLength={120} placeholder="Ej. Pizza personal gratis" value={reward} onChange={e => setReward(e.target.value)} /></FormField>
          <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
            <div className="min-w-0">
              <label htmlFor="card-goal" className="text-sm font-semibold text-slate-800">Sellos necesarios</label>
              <div className="mt-1.5 flex items-center gap-1">
                <button type="button" aria-label="Restar un sello" disabled={goalLocked || goalNumber <= 1} className="grid size-11 shrink-0 place-items-center rounded-lg border border-slate-300 text-teal-800 disabled:opacity-40" onClick={() => setGoal(String(Math.max(1, (Number.isInteger(goalNumber) ? goalNumber : 1) - 1)))}><Icon name="minus" /></button>
                <input id="card-goal" className={inputClassName + ' min-w-0 px-1 text-center'} type="number" inputMode="numeric" min={1} max={2147483647} step={1} required disabled={goalLocked} value={goal} onChange={e => setGoal(e.target.value)} />
                <button type="button" aria-label="Agregar un sello" disabled={goalLocked || goalNumber >= 2147483647} className="grid size-11 shrink-0 place-items-center rounded-lg border border-slate-300 text-teal-800 disabled:opacity-40" onClick={() => setGoal(String(Math.min(2147483647, Math.max(1, (Number.isInteger(goalNumber) ? goalNumber : 0) + 1))))}><Icon name="plus" /></button>
              </div>
            </div>
            <FormField label="Compra mínima (S/)"><input className={inputClassName} type="number" inputMode="decimal" min={0} step="0.01" placeholder="Sin mínimo" disabled={locked} value={minimum} onChange={e => setMinimum(e.target.value)} /></FormField>
          </div>
          <FormField label="Premios disponibles" hint={setup.reward ? 'Para agregar unidades, usa Reponer premios.' : 'Puedes comenzar con cero.'}><input className={inputClassName} type="number" inputMode="numeric" min={0} max={2147483647} step={1} required disabled={!!setup.reward} value={stock} onChange={e => setStock(e.target.value)} /></FormField>
          <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" className="size-5 shrink-0 accent-emerald-800" disabled={locked} checked={allowVisit} onChange={e => setAllowVisit(e.target.checked)} /> Permitir un sello por visita sin compra.</label>
        </fieldset>
        <button className={primaryButtonClassName + ' w-full'} disabled={disabled} type="submit">{saving ? 'Guardando…' : 'Guardar tarjeta'}</button>
      </form>
    </section>
  )
}

function InventorySection({ businessId, onSaved, controls }: { businessId: string; onSaved: () => Promise<void>; controls: PanelControls }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [quantity, setQuantity] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const busy = useRef(false)
  const pending = useRef<{ key: string; quantity: number } | null>(null)
  const { session } = useSession()
  const storageKey = 'fideliza.replenish.' + session?.user.id + '.' + businessId

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy.current) return
    const amount = Number(quantity)
    if (!Number.isInteger(amount) || amount <= 0 || amount > 2147483647) { setError('Ingresa una cantidad entera positiva.'); return }
    if (!controls.beginOperation()) return
    busy.current = true
    setSaving(true)
    setError(null)
    setMessage(null)
    let wasPending = true
    try {
      const stored = localStorage.getItem(storageKey)
      if (!pending.current && stored) pending.current = JSON.parse(stored) as { key: string; quantity: number }
      if (pending.current && pending.current.quantity !== amount) {
        setQuantity(String(pending.current.quantity))
        throw new Error('Hay una reposición pendiente de confirmar. Reintenta la cantidad anterior antes de agregar otra.')
      }
      wasPending = !!pending.current
      pending.current ??= { key: crypto.randomUUID(), quantity: amount }
      localStorage.setItem(storageKey, JSON.stringify(pending.current))
      await replenishInitialReward(businessId, amount, pending.current.key)
      localStorage.removeItem(storageKey)
      pending.current = null
      setQuantity('')
      setMessage('Premios agregados correctamente.')
      await onSaved()
      dialog.current?.close()
    } catch (e) {
      // Only clear a definitive rejection if this was a fresh attempt. A replay may have committed earlier.
      if (isDefinitiveInputError(e) && !wasPending) {
        localStorage.removeItem(storageKey)
        pending.current = null
      }
      setError(e instanceof Error ? e.message : 'No pudimos confirmar la reposición. Reintenta la misma cantidad.')
    } finally { busy.current = false; setSaving(false); controls.endOperation() }
  }

  return <section className="min-w-0">
    <button className="flex min-h-28 w-full flex-col items-center justify-center gap-1 rounded-2xl border border-emerald-200 bg-white p-3 text-center text-emerald-800 hover:bg-emerald-50 disabled:opacity-50" type="button" disabled={controls.operating} onClick={() => dialog.current?.showModal()}><Icon name="package" className="size-7" /><span className="text-sm font-bold">Reponer premios</span></button>
    {message && <p role="status" className="mt-1 text-xs text-emerald-800">{message}</p>}
    <dialog ref={dialog} aria-labelledby="inventory-title" onCancel={event => { if (saving) event.preventDefault() }} className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-sm overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-xl backdrop:bg-slate-950/40">
      <div className="flex items-center justify-between gap-2"><h2 id="inventory-title" className="text-lg font-bold">Reponer premios</h2><button type="button" aria-label="Cerrar reposición" disabled={saving} className="grid size-11 place-items-center rounded-lg text-slate-600" onClick={() => dialog.current?.close()}><Icon name="close" /></button></div>
      <form onSubmit={submit} className="space-y-3">
        {error && <Alert tone="error">{error}</Alert>}
        <FormField label="¿Cuántos premios vas a agregar?"><input className={inputClassName} type="number" inputMode="numeric" min={1} max={2147483647} step={1} required value={quantity} disabled={saving || controls.operating} onChange={e => setQuantity(e.target.value)} /></FormField>
        <button className={primaryButtonClassName + ' w-full'} type="submit" disabled={saving || controls.operating}>{saving ? 'Agregando…' : 'Agregar premios'}</button>
      </form>
    </dialog>
  </section>
}

function JoinCodeSection({ businessId, token, onSaved, controls }: { businessId: string; token: string | null; onSaved: () => Promise<void>; controls: PanelControls }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [issued, setIssued] = useState<JoinCodeResult | null>(null)
  const [qr, setQr] = useState<{ url: string; image: string | null } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [working, setWorking] = useState(false)
  const busy = useRef(false)
  const manualCode = issued?.qr_token === token ? issued.manual_code : null
  const url = token ? window.location.origin + '/unirse/' + businessId + '?qr=' + encodeURIComponent(token) : null
  const manualUrl = window.location.origin + '/unirse/' + businessId
  const image = qr?.url === url ? qr.image : null

  useEffect(() => {
    if (!url) return
    let active = true
    QRCode.toDataURL(url, { margin: 4, width: 480, errorCorrectionLevel: 'M' })
      .then(value => { if (active) setQr({ url, image: value }) })
      .catch(() => { if (active) setQr({ url, image: null }) })
    return () => { active = false }
  }, [url])

  async function changeCode(revoke: boolean) {
    if (busy.current) return
    if (!window.confirm(revoke ? '¿Revocar el QR y el código manual actuales? Los clientes ya afiliados conservarán su tarjeta.' : '¿Emitir un nuevo QR y código manual? Cualquier código anterior dejará de funcionar, incluso uno antiguo no recuperable.')) return
    if (!controls.beginOperation()) return
    busy.current = true
    setWorking(true)
    setError(null)
    setMessage(null)
    setIssued(null)
    try {
      if (revoke) { await revokeBusinessJoinCode(businessId); setMessage('Código revocado.') }
      else { const result = await regenerateBusinessJoinCode(businessId); setIssued(result); setMessage('Nuevo QR emitido. Guarda el código manual ahora; no se puede recuperar después.') }
      await onSaved()
    } catch (e) { setError(e instanceof Error ? e.message : 'No pudimos cambiar el código. Actualiza el estado antes de reintentar.'); await onSaved() }
    finally { busy.current = false; setWorking(false); controls.endOperation() }
  }

  async function copy(value: string) {
    try { await navigator.clipboard.writeText(value); setMessage('Copiado.') }
    catch { setMessage('No se pudo copiar automáticamente. Puedes seleccionar el texto.') }
  }

  return <section className="min-w-0">
    <button type="button" className="flex min-h-28 w-full flex-col items-center justify-center gap-1 rounded-2xl border border-emerald-200 bg-white p-3 text-center text-emerald-800 hover:bg-emerald-50 disabled:opacity-50" disabled={controls.operating} onClick={() => dialog.current?.showModal()}><Icon name="qr" className="size-7" /><span className="text-sm font-bold">Invitar clientes</span></button>
    <dialog ref={dialog} aria-labelledby="invite-title" onCancel={event => { if (working) event.preventDefault() }} className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-xl backdrop:bg-slate-950/40">
    <div className="flex items-center justify-between gap-2"><h2 id="invite-title" className="text-lg font-bold">Invitar clientes</h2><button type="button" aria-label="Cerrar invitaciones" disabled={working} className="grid size-11 place-items-center rounded-lg text-slate-600" onClick={() => dialog.current?.close()}><Icon name="close" /></button></div>
    <div className="space-y-3">
    <p className="text-sm text-slate-600">Comparte este QR para que tus clientes obtengan su tarjeta. El enlace se mantiene al recargar.</p>
    {error && <Alert tone="error">{error}</Alert>}
    {message && <Alert>{message}</Alert>}
    {url && <div className="grid gap-4 sm:grid-cols-[auto_1fr]">
      <div>{image ? <><img className="w-56 max-w-full" src={image} alt="QR para obtener una tarjeta del negocio" width={224} height={224} /><a className={secondaryButtonClassName} href={image} download="qr-fidelizacion.png">Descargar QR para imprimir</a></> : qr?.url === url ? <Alert tone="warning">No pudimos dibujar el QR. Usa el enlace.</Alert> : <LoadingMessage>Preparando QR…</LoadingMessage>}</div>
      <div className="min-w-0 space-y-3">
        <p className="break-all rounded-lg bg-slate-100 p-3 text-sm">{url}</p>
        <button className={primaryButtonClassName} type="button" onClick={() => void copy(url)}>Copiar enlace</button>
        {manualCode ? <div><p className="text-sm font-semibold">Código manual (guárdalo ahora)</p><p className="font-mono text-3xl tracking-widest">{manualCode}</p><button className={secondaryButtonClassName} type="button" onClick={() => void copy(manualCode)}>Copiar código</button></div> : <p className="text-sm text-slate-600">El código manual solo se muestra al emitirlo. Si ya lo guardaste, puedes seguir usándolo.</p>}
        <p className="break-all text-sm">{manualUrl}</p><button className={secondaryButtonClassName} type="button" onClick={() => void copy(manualUrl)}>Copiar enlace para código manual</button>
      </div>
    </div>}
    {!url && <Alert tone="info">No hay un QR recuperable. Si tienes un QR antiguo, sigue siendo válido mientras no lo revoques y el negocio esté habilitado.</Alert>}
    <div className="flex flex-wrap gap-3"><button type="button" className={url ? secondaryButtonClassName : primaryButtonClassName} disabled={working || controls.operating} onClick={() => void changeCode(false)}>{working ? 'Procesando…' : url ? 'Renovar QR y código' : 'Emitir QR y código'}</button><button type="button" className={secondaryButtonClassName} disabled={working || controls.operating} onClick={() => void changeCode(true)}>Revocar códigos</button></div>
    </div>
    </dialog>
  </section>
}
