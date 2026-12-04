import QRCode from 'qrcode'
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
    <section className="mx-auto max-w-5xl space-y-8 px-5 py-14 sm:px-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageHeader eyebrow="Panel del negocio" title={setup.business.name} description={`${setup.business.address} · ${setup.business.district}`} />
        <div className="flex flex-wrap gap-2"><StatusBadge status={setup.business.status} /><Link className={secondaryButtonClassName} to="/cuenta">Mis negocios</Link></div>
      </div>

      {setup.business.ruc ? (
        <p className="text-sm text-slate-600">RUC: <span className="font-semibold text-slate-900">{setup.business.ruc}</span></p>
      ) : (
        <p className="text-sm text-slate-600">RUC no registrado.</p>
      )}

      {setup.business.status === 'PENDING' ? (
        <Alert tone="info">
          Estamos revisando tu solicitud. Puedes preparar tu tarjeta ahora; todavía no podrás incorporar clientes.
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

      <button className={secondaryButtonClassName} type="button" disabled={operating} onClick={() => void refresh()}>Actualizar estado</button>
      {['PENDING', 'ACTIVE'].includes(setup.business.status) && (
        <CardPreparation key={JSON.stringify([setup.program, setup.reward])} setup={setup} onSaved={loadSetup} controls={controls} />
      )}
      {['PENDING', 'ACTIVE'].includes(setup.business.status) && setup.reward?.is_active && <InventorySection businessId={businessId} onSaved={loadSetup} controls={controls} />}
      {setup.business.status === 'ACTIVE' && setup.program?.status === 'ACTIVE' && setup.reward?.is_active && setup.branches.some(branch => branch.is_active) && (
        <JoinCodeSection businessId={businessId} token={setup.join_code?.qr_token ?? null} onSaved={loadSetup} controls={controls} />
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
  const [step, setStep] = useState(0)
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
  const ready = setup.business.status === 'ACTIVE' && setup.program?.status === 'ACTIVE' && !!setup.reward?.is_active && setup.branches.some(b => b.is_active)

  async function next(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy.current) return
    setError(null)
    if (step === 0 && reward.trim().length < 2) { setError('Escribe el nombre del premio.'); return }
    if (step === 1 && (!Number.isInteger(Number(goal)) || Number(goal) <= 0 || (minimum !== '' && (!Number.isFinite(Number(minimum)) || Number(minimum) < 0)))) { setError('Revisa los sellos y la compra mínima.'); return }
    if (step < 2) { setStep(step + 1); return }
    if (!stock.trim() || !Number.isInteger(Number(stock)) || Number(stock) < 0) { setError('Ingresa una cantidad entera mayor o igual a cero.'); return }
    if (!controls.beginOperation()) return
    busy.current = true
    setSaving(true)
    try {
      await configureInitialCard(setup.business.id, setup.program?.name ?? (setup.business.name + ' · Sellos').slice(0, 120), minimum === '' ? null : Number(minimum), allowVisit, reward.trim(), Number(goal), Number(stock))
      setEditing(false)
      await onSaved()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pudimos guardar tu tarjeta. Puedes reintentar.')
    } finally { busy.current = false; setSaving(false); controls.endOperation() }
  }

  if (!editing && setup.reward) return (
    <section className="space-y-4 rounded-3xl bg-emerald-900 p-6 text-white sm:p-8">
      <p className="text-sm font-semibold text-emerald-200">{ready ? '¡Tu tarjeta está lista!' : 'Tu tarjeta está preparada'}</p>
      <h2 className="text-2xl font-bold">{setup.reward.name}</h2>
      <p>{setup.reward.cost} sellos para ganar</p>
      <p className="text-3xl font-bold">{setup.reward.available_quantity} <span className="text-lg">disponibles</span></p>
      {!ready && <p>La tarjeta podrá recibir clientes cuando se cumplan los requisitos de activación.</p>}
      <button type="button" className={secondaryButtonClassName} disabled={controls.operating} onClick={() => { setStep(0); setEditing(true) }}>Editar tarjeta</button>
    </section>
  )

  return (
    <section className="mx-auto max-w-xl space-y-4 rounded-3xl border border-emerald-100 bg-white p-6 shadow-sm sm:p-8">
      <p className="text-sm font-bold text-emerald-800">Configura tu tarjeta · Paso {step + 1} de 3</p>
      <div className="flex gap-2" aria-hidden="true">{[0, 1, 2].map(i => <span key={i} className={'h-1.5 flex-1 rounded-full ' + (i <= step ? 'bg-emerald-800' : 'bg-slate-200')} />)}</div>
      <h2 className="text-2xl font-bold">{['¿Qué quieres regalar a tus clientes?', '¿Cuántos sellos necesitan para ganar?', '¿Cuántos premios tienes disponibles?'][step]}</h2>
      {locked && <Alert>Los sellos necesarios y las condiciones de compra se mantienen para respetar las tarjetas existentes. Si todavía no tienes premio, puedes configurar el primero.</Alert>}
      {error && <Alert tone="error">{error}</Alert>}
      <form className="space-y-5" onSubmit={next}>
        {step === 0 && <FormField label="Nombre del premio"><input className={inputClassName} required minLength={2} maxLength={120} placeholder="Ej. Pizza personal gratis" value={reward} onChange={e => setReward(e.target.value)} /></FormField>}
        {step === 1 && <>
          <FormField label="Sellos para ganar"><input className={inputClassName} type="number" min={1} max={2147483647} step={1} required disabled={locked && !!setup.reward} value={goal} onChange={e => setGoal(e.target.value)} /></FormField>
          <FormField label="Compra mínima (S/)" hint="Deja vacío si no hay mínimo."><input className={inputClassName} type="number" min={0} step="0.01" disabled={locked} value={minimum} onChange={e => setMinimum(e.target.value)} /></FormField>
          <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-1 size-4 accent-emerald-800" disabled={locked} checked={allowVisit} onChange={e => setAllowVisit(e.target.checked)} /> Permitir un sello por visita sin compra.</label>
        </>}
        {step === 2 && <FormField label="Premios disponibles" hint={setup.reward ? 'El stock existente se conserva; podrás reponer premios desde el panel.' : 'Puedes comenzar con cero.'}><input className={inputClassName} type="number" min={0} max={2147483647} step={1} required disabled={!!setup.reward} value={stock} onChange={e => setStock(e.target.value)} /></FormField>}
        <button className={primaryButtonClassName + ' w-full'} disabled={saving || controls.operating} type="submit">{saving ? 'Guardando…' : step === 2 ? 'Guardar tarjeta' : 'Continuar'}</button>
        {step > 0 && <button className={secondaryButtonClassName + ' w-full'} disabled={saving || controls.operating} type="button" onClick={() => setStep(step - 1)}>Volver</button>}
        {setup.reward && <button className={secondaryButtonClassName + ' w-full'} disabled={saving || controls.operating} type="button" onClick={() => { setEditing(false); setStep(0) }}>Cancelar edición</button>}
      </form>
    </section>
  )
}

function InventorySection({ businessId, onSaved, controls }: { businessId: string; onSaved: () => Promise<void>; controls: PanelControls }) {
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
    } catch (e) {
      // Only clear a definitive rejection if this was a fresh attempt. A replay may have committed earlier.
      if (isDefinitiveInputError(e) && !wasPending) {
        localStorage.removeItem(storageKey)
        pending.current = null
      }
      setError(e instanceof Error ? e.message : 'No pudimos confirmar la reposición. Reintenta la misma cantidad.')
    } finally { busy.current = false; setSaving(false); controls.endOperation() }
  }

  return <section className="rounded-2xl border border-emerald-100 bg-white p-6">
    <h2 className="text-xl font-bold">Reponer premios</h2>
    <form onSubmit={submit} className="mt-4 space-y-4">
      {error && <Alert tone="error">{error}</Alert>}
      {message && <Alert tone="success">{message}</Alert>}
      <FormField label="¿Cuántos premios vas a agregar?"><input className={inputClassName} type="number" min={1} max={2147483647} step={1} required value={quantity} disabled={saving || controls.operating} onChange={e => setQuantity(e.target.value)} /></FormField>
      <button className={primaryButtonClassName} type="submit" disabled={saving || controls.operating}>{saving ? 'Agregando…' : 'Agregar premios'}</button>
    </form>
  </section>
}

function JoinCodeSection({ businessId, token, onSaved, controls }: { businessId: string; token: string | null; onSaved: () => Promise<void>; controls: PanelControls }) {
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

  return <section className="space-y-4 rounded-2xl border border-emerald-100 bg-white p-6">
    <h2 className="text-xl font-bold">Invitar clientes</h2>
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
  </section>
}
