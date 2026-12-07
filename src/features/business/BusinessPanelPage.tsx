import QRCode from 'qrcode'
import { AccessHeading } from '../../components/AccessHeading'
import { StampCheckout } from './StampCheckout'
import { Icon } from '../../components/Icon'
import type { IconName } from '../../components/Icon'
import { ownerViewFromSearch } from '../../app/ownerNavigation'
import { createPortal } from 'react-dom'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router'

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
  recoverRewardReplenishment,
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
  const { session } = useSession()
  const [searchParams] = useSearchParams()
  const view = ownerViewFromSearch(searchParams.toString())
  const requestedSection = searchParams.get('seccion')
  const section = view === 'tarjeta' ? requestedSection === 'premios' ? 'premios' : 'programa' : view === 'inicio' && requestedSection === 'invitaciones' ? 'invitaciones' : null
  const panelUrl = '/panel/' + businessId
  const cardUrl = panelUrl + '?vista=tarjeta'
  const inviteUrl = panelUrl + '?vista=inicio&seccion=invitaciones'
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

  const canPrepare = ['PENDING', 'ACTIVE'].includes(setup.business.status)
  const ready = setup.business.status === 'ACTIVE' && setup.program?.status === 'ACTIVE' && !!setup.reward?.is_active && setup.branches.some(b => b.is_active)
  return (
    <section className="mx-auto w-full max-w-lg space-y-3 px-[18px] py-5 sm:py-8">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0"><p className="break-words font-bold">{setup.business.name}</p><p className="text-xs text-fidelia-muted">{setup.business.district}</p></div>
        <StatusBadge status={setup.business.status} />
      </div>
      <AccessHeading eyebrow="Mi negocio" title={section === 'invitaciones' ? 'Invitar clientes' : view === 'tarjeta' ? 'Mi tarjeta' : view === 'actividad' ? 'Actividad' : view === 'negocio' ? 'Mi negocio' : 'Inicio'} />
      <div className={view === 'inicio' && !section ? 'space-y-3' : 'hidden'} inert={view !== 'inicio' || !!section}>
      {setup.business.status === 'PENDING' && <section className="grid gap-2 rounded-[20px] border border-fidelia-line bg-white p-4"><h2 className="text-xl font-bold tracking-tight">¡Ya casi estás!</h2><p className="text-sm leading-relaxed text-fidelia-muted">Tu tarjeta se habilitará cuando FIDELIA apruebe el negocio. Mientras tanto puedes prepararla; aún no puedes incorporar clientes.</p><button className={secondaryButtonClassName+' w-full'} type="button" disabled={operating} onClick={() => void refresh()}>Actualizar estado</button></section>}

      {setup.business.status === 'REJECTED' ? (
        <ResubmitForm business={setup.business} onDone={loadSetup} />
      ) : null}

      {setup.business.status === 'SUSPENDED' || setup.business.status === 'CLOSED' ? (
        <Alert tone="warning">
          El negocio está {setup.business.status === 'SUSPENDED' ? 'suspendido' : 'cerrado'}. No se pueden
          generar códigos ni afiliaciones nuevas.
        </Alert>
      ) : null}


      </div>
      {/* Keep checkout mounted for pending operations; leaving Inicio releases the camera. */}
      <div className={view === 'inicio' && !section ? '' : 'hidden'} inert={view !== 'inicio' || !!section}>
      {session && <StampCheckout businessId={businessId} userId={session.user.id} rewardName={setup.reward?.name ?? 'Premio'} goal={setup.reward?.cost ?? 1} eligible={setup.business.status === 'ACTIVE' && setup.program?.status === 'ACTIVE' && !!setup.reward?.is_active && setup.branches.some(b=>b.is_active)} disabled={operating} visible={view === 'inicio' && !section} />}
      </div>
      {view === 'inicio' && !section && <>
        {canPrepare && !ready && <Link className={primaryButtonClassName+' w-full'} to={cardUrl}>{setup.reward ? 'Ver mi tarjeta' : 'Crea tu tarjeta'}</Link>}
        {ready && setup.reward?.available_quantity === 0 && <Link className={secondaryButtonClassName+' w-full gap-2'} to={cardUrl+'&seccion=premios'}><Icon name="alert"/>Reponer premio agotado</Link>}
        {ready && <Link className={secondaryButtonClassName+' w-full gap-2'} to={inviteUrl}><Icon name="qr"/>Invitar clientes</Link>}
        {setup.business.status !== 'PENDING' && setup.business.status !== 'ACTIVE' && <button className={secondaryButtonClassName+' w-full gap-2'} type="button" disabled={operating} onClick={()=>void refresh()}><Icon name="refresh"/>Actualizar estado</button>}
      </>}
      {view === 'actividad' && <><section className="grid gap-2 rounded-[20px] border border-fidelia-line bg-white p-5 text-center"><Icon name="clock" className="mx-auto size-8 text-fidelia-brand"/><h2 className="font-bold">Historial en preparación</h2><p className="text-sm text-fidelia-muted">El registro de operaciones y los indicadores estarán disponibles en una próxima etapa.</p></section><Link className={primaryButtonClassName+' w-full'} to={panelUrl}>Volver a atención</Link></>}
      {view === 'negocio' && <div className="space-y-3">
        <section className="grid gap-2 rounded-[20px] border border-fidelia-line bg-white p-4"><h2 className="font-bold">Datos del negocio</h2><p className="break-words text-sm">{setup.business.address}</p><p className="text-sm text-fidelia-muted">{setup.business.ruc ? 'RUC: '+setup.business.ruc : 'RUC no registrado'}</p></section>
        <section className="grid gap-2 rounded-[20px] border border-fidelia-line bg-white p-4"><h2 className="font-bold">Mis locales</h2>{setup.branches.filter(branch=>branch.is_active).map(branch=><p key={branch.id} className="break-words text-sm">{branch.name}</p>)}</section>
        <ManagementLink to="/panel" icon="store" label="Mis negocios" />
        <button className={secondaryButtonClassName+' w-full gap-2'} type="button" disabled={operating} onClick={()=>void refresh()}><Icon name="refresh"/>Actualizar estado</button>
      </div>}
      {view === 'tarjeta' && <nav aria-label="Secciones de tarjeta" className="grid grid-cols-2 gap-2 rounded-xl bg-white p-1 border border-fidelia-line">{[{id:'programa',label:'Mi tarjeta',to:cardUrl},{id:'premios',label:'Premios',to:cardUrl+'&seccion=premios'}].map(item=><Link key={item.id} to={item.to} aria-current={section===item.id?'page':undefined} className={'flex min-h-11 items-center justify-center rounded-lg text-sm font-bold '+(section===item.id?'bg-fidelia-brand text-white':'text-fidelia-brand')}>{item.label}</Link>)}</nav>}
      <div className={section === 'programa' ? 'space-y-3' : 'hidden'} inert={section !== 'programa'}>
        {canPrepare ? <CardPreparation key={JSON.stringify([setup.program, setup.reward])} setup={setup} onSaved={loadSetup} controls={controls} /> : <Alert tone="warning">Este negocio no permite editar el programa en su estado actual.</Alert>}
        {setup.reward && <section className="grid gap-2 rounded-[20px] border border-fidelia-line bg-white p-4"><h2 className="text-lg font-bold">Reglas del programa</h2><p className="text-sm">Un sello por compra válida.</p><p className="text-sm text-fidelia-muted">{setup.program?.rules_locked ? 'Meta y condiciones protegidas por afiliaciones anteriores.' : 'Puedes ajustar las reglas antes de afiliar clientes.'}</p></section>}
      </div>
      <div className={section === 'premios' ? 'space-y-3' : 'hidden'} inert={section !== 'premios'}>
        <section className="grid gap-3 rounded-[20px] border border-fidelia-line bg-white p-4">
          {setup.reward ? <>
            <div className="flex items-center gap-3"><span className="grid size-12 shrink-0 place-items-center rounded-xl bg-fidelia-mint text-fidelia-brand"><Icon name="gift" className="size-6"/></span><div className="min-w-0 flex-1"><h2 className="break-words font-bold">{setup.reward.name}</h2><p className="text-sm text-fidelia-muted">{setup.reward.cost} sellos · {setup.reward.is_active?'Visible':'No disponible'}</p></div></div>
            <div className="flex items-center justify-between gap-2 border-t border-fidelia-line pt-3"><div className="min-w-0"><p className="text-xs text-fidelia-muted">Disponibles</p><p className="break-words text-2xl font-bold">{setup.reward.available_quantity}</p></div>{setup.reward.available_quantity===0 && <span className="rounded-lg bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-900">Agotado</span>}</div>
          </> : <p className="text-sm text-fidelia-muted">Primero configura tu tarjeta para registrar un premio.</p>}
          <InventorySection visible={section === 'premios'} businessId={businessId} canReplenish={['PENDING', 'ACTIVE'].includes(setup.business.status) && setup.reward?.is_active === true} onSaved={loadSetup} controls={controls} />
        </section>
        <p className="text-xs text-fidelia-muted">Por ahora puedes administrar el inventario de tu primer premio. Los premios adicionales y canjes se habilitarán en una próxima entrega.</p>
      </div>
      <div className={section === 'invitaciones' ? 'space-y-3' : 'hidden'} inert={section !== 'invitaciones'}>
        <Link className={secondaryButtonClassName+' w-full'} to={panelUrl}>Volver a inicio</Link>
        {ready ? <JoinCodeSection visible={section === 'invitaciones'} businessId={businessId} businessName={setup.business.name} joinCode={setup.join_code} hasActiveCode={setup.has_active_join_code} onSaved={loadSetup} controls={controls} /> : <Alert tone="info">Podrás invitar clientes cuando tu negocio y tarjeta estén activos.</Alert>}
      </div>
    </section>
  )
}

function ManagementLink({ to, icon, label }: { to: string; icon: IconName; label: string }) {
  return <Link to={to} className="flex min-h-14 items-center gap-3 rounded-[14px] border border-fidelia-line bg-white px-4 py-3 font-bold text-fidelia-brand hover:bg-fidelia-mint/40 focus-visible:outline-2 focus-visible:outline-offset-2"><Icon name={icon}/><span className="flex-1">{label}</span><Icon name="chevron" className="size-4"/></Link>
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
  const [step, setStep] = useState(0)
  const [customGoal, setCustomGoal] = useState(![5, 8, 10, 12].includes(setup.reward?.cost ?? 10))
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
    setStep(0)
    setCustomGoal(![5, 8, 10, 12].includes(setup.reward?.cost ?? 10))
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
    <section className="space-y-3 rounded-2xl bg-linear-to-br from-[#086653] to-fidelia-dark p-5 text-white">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-semibold text-emerald-100"><Icon name="card" />Programa de sellos</p>
        <button type="button" className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg px-2 text-sm font-semibold hover:bg-emerald-800 focus-visible:outline-2 disabled:opacity-50" disabled={disabled} onClick={() => { setStep(0); setError(null); setEditing(true) }}><Icon name="edit" />Editar tarjeta</button>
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

  function advance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    if (step === 0) {
      if (reward.trim().length < 2 || reward.trim().length > 120) { setError('Escribe un nombre de premio de 2 a 120 caracteres.'); return }
      if (!Number.isInteger(goalNumber) || goalNumber < 1 || goalNumber > 2147483647) { setError('Ingresa una cantidad válida de sellos.'); return }
      setStep(1)
    } else if (step === 1) {
      if (minimum !== '' && (!Number.isFinite(Number(minimum)) || Number(minimum) < 0)) { setError('Revisa la compra mínima.'); return }
      if (!stock.trim() || !Number.isInteger(Number(stock)) || Number(stock) < 0 || Number(stock) > 2147483647) { setError('Ingresa una cantidad entera mayor o igual a cero.'); return }
      setStep(2)
    } else void save(event)
  }

  return (
    <section className="space-y-3 rounded-[20px] border border-fidelia-line bg-white p-3 sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0"><p className="text-xs font-extrabold uppercase tracking-wide text-fidelia-brand">Paso {step + 1} de 3</p><h2 className="text-xl font-bold">{['Elige tu premio', 'Define las condiciones', 'Revisa tu tarjeta'][step]}</h2></div>
        {setup.reward && <button type="button" className="inline-flex min-h-11 items-center gap-1 px-2 text-sm font-semibold text-slate-600" disabled={disabled} onClick={cancel}><Icon name="close" />Cancelar</button>}
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-fidelia-mint" role="progressbar" aria-label="Progreso de configuración" aria-valuemin={0} aria-valuemax={3} aria-valuenow={step+1}><div className="h-full rounded-full bg-fidelia-brand" style={{width: ((step+1)/3*100)+'%'}} /></div>
      <div className="space-y-1.5 rounded-xl bg-fidelia-dark p-3 text-white">
        <p className="text-xs font-semibold text-emerald-100">Vista previa · {setup.business.name}</p>
        <p className="break-words text-lg font-bold">{reward.trim() || 'Tu premio'}</p>
        <p className="text-sm text-emerald-100">{previewCount ? 'Completa ' + goalNumber + ' sellos y gana' : 'Define tu meta de sellos'}</p>
        {goalNumber <= 10 && previewCount > 0 ? <div className="flex flex-wrap items-center gap-1" aria-hidden="true">{Array.from({ length: previewCount }, (_, i) => <span key={i} className="grid size-6 place-items-center rounded-full border border-emerald-400">{i === goalNumber - 1 ? <Icon name="gift" className="size-4" /> : <span className="size-2 rounded-full border border-emerald-300" />}</span>)}</div> : previewCount > 0 && <div className="flex items-center gap-2 text-xs"><div className="h-2 flex-1 rounded-full bg-white/25" />0 de {goalNumber}</div>}
        {step > 0 && <p className="break-words text-xs text-emerald-100">1 sello por compra{minimum !== '' && Number(minimum)>0 ? ' desde S/ '+minimum : ' válida'}{allowVisit ? ' o visita sin compra' : ''}</p>}
      </div>
      {locked && <Alert><span className="flex items-start gap-2"><Icon name="lock" className="size-5 shrink-0" />Las condiciones ofrecidas a tus clientes están protegidas.</span></Alert>}
      {error && <Alert tone="error">{error}</Alert>}
      <form className="space-y-3" onSubmit={advance}>
        <fieldset disabled={disabled} className="min-w-0 space-y-3">
          {step === 0 && <>
            <FormField label="¿Qué vas a regalar?"><input className={inputClassName} required minLength={2} maxLength={120} placeholder="Ej. Pizza personal gratis" value={reward} onChange={e => setReward(e.target.value)} /></FormField>
            <fieldset disabled={goalLocked} className="min-w-0 space-y-2"><legend className="text-sm font-semibold">Sellos para ganar</legend>
              <div className="grid grid-cols-4 gap-1.5">{[5,8,10,12].map(n=><button key={n} type="button" aria-pressed={!customGoal && goalNumber===n} className={'min-h-11 rounded-lg border px-1 text-sm font-bold '+(!customGoal && goalNumber===n?'border-fidelia-brand bg-fidelia-brand text-white':'border-fidelia-line text-fidelia-brand')} onClick={()=>{setGoal(String(n));setCustomGoal(false)}}>{n}</button>)}</div>
              {!goalLocked && <button type="button" className="min-h-11 text-sm font-semibold text-fidelia-brand underline" aria-expanded={customGoal} onClick={()=>setCustomGoal(!customGoal)}>{customGoal?'Ocultar cantidad personalizada':'Otra cantidad'}</button>}
              {(customGoal || goalLocked) && <FormField label="Cantidad de sellos"><input className={inputClassName} type="number" inputMode="numeric" min={1} max={2147483647} step={1} required disabled={goalLocked} value={goal} onChange={e=>setGoal(e.target.value)} /></FormField>}
            </fieldset>
          </>}
          {step === 1 && <>
            <FormField label="Compra mínima (S/)"><input className={inputClassName} type="number" inputMode="decimal" min={0} step="0.01" placeholder="Sin mínimo" disabled={locked} value={minimum} onChange={e=>setMinimum(e.target.value)} /></FormField>
            <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" className="size-5 shrink-0 accent-emerald-800" disabled={locked} checked={allowVisit} onChange={e=>setAllowVisit(e.target.checked)} /> Permitir un sello por visita sin compra.</label>
            <FormField label="Premios disponibles" hint={setup.reward?'Para agregar unidades, usa Reponer premios.':'Puedes comenzar con cero.'}><input className={inputClassName} type="number" inputMode="numeric" min={0} max={2147483647} step={1} required disabled={!!setup.reward} value={stock} onChange={e=>setStock(e.target.value)} /></FormField>
          </>}
          {step === 2 && <div className="space-y-2 rounded-xl border border-fidelia-line p-3 text-sm"><p className="font-bold">Todo listo para guardar</p><p>{stock} premios disponibles</p><p>{minimum === '' || Number(minimum)===0 ? 'Sin compra mínima' : 'Compra mínima: S/ '+minimum}</p><p>{allowVisit?'También por visita sin compra':'Por compra válida'}</p>{!setup.reward && <p className="text-xs text-fidelia-muted">La tarjeta se habilita cuando el negocio esté aprobado y cumpla las condiciones de activación.</p>}</div>}
        </fieldset>
        <div className={step>0?'grid grid-cols-2 gap-2':'grid gap-2'}>
          {step>0 && <button type="button" className={secondaryButtonClassName} disabled={disabled} onClick={()=>{setStep(step-1);setError(null)}}>Atrás</button>}
          <button className={primaryButtonClassName+' w-full'} disabled={disabled} type="submit">{saving?'Guardando…':step<2?'Continuar':setup.reward?'Guardar tarjeta':'Crear mi tarjeta'}</button>
        </div>
      </form>
    </section>
  )
}

type PendingReplenishment = { key: string; quantity: number }
function readReplenishment(storageKey: string): PendingReplenishment | null {
  const raw = localStorage.getItem(storageKey)
  if (!raw) return null
  const value = JSON.parse(raw) as PendingReplenishment
  if (!value || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.key) || !Number.isInteger(value.quantity) || value.quantity <= 0 || value.quantity > 2147483647) throw new Error('No pudimos leer la reposición pendiente. No borres los datos; solicita asistencia.')
  return value
}

function InventorySection({ businessId, canReplenish, onSaved, controls, visible }: { visible: boolean; businessId: string; canReplenish: boolean; onSaved: () => Promise<void>; controls: PanelControls }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const [customQuantity, setCustomQuantity] = useState(false)
  useEffect(() => { if (!visible && dialog.current?.open) dialog.current.close() }, [visible])
  const { session } = useSession()
  const storageKey = 'fideliza.replenish.' + session?.user.id + '.' + businessId
  const [initial] = useState(() => {
    try { return { pending: readReplenishment(storageKey), error: null } }
    catch { return { pending: null, error: 'No pudimos leer la reposición pendiente. No borres los datos; solicita asistencia.' } }
  })
  const [pending, setPending] = useState(initial.pending)
  const [quantity, setQuantity] = useState(initial.pending ? String(initial.pending.quantity) : '')
  const [error, setError] = useState<string | null>(initial.error)
  const [message, setMessage] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const busy = useRef(false)

  function open() {
    setCustomQuantity(false)
    try {
      const stored = readReplenishment(storageKey)
      setPending(stored)
      setQuantity(stored ? String(stored.quantity) : '')
      setError(null)
    } catch { setError('No pudimos leer la reposición pendiente. No borres los datos; solicita asistencia.') }
    dialog.current?.showModal()
  }

  async function execute(mode: 'submit' | 'recover') {
    if (busy.current || !controls.beginOperation()) return
    busy.current = true
    setSaving(true)
    setError(null)
    setMessage(null)
    let sent: PendingReplenishment | null = null
    let fresh = false
    try {
      const stored = readReplenishment(storageKey)
      if (pending && (!stored || pending.key !== stored.key || pending.quantity !== stored.quantity)) {
        setPending(stored)
        setQuantity(stored ? String(stored.quantity) : '')
        throw new Error('La operación pendiente cambió en otra ventana. Revisa el inventario antes de continuar.')
      }
      if (stored && !pending) {
        setPending(stored)
        setQuantity(String(stored.quantity))
        throw new Error('Hay una reposición pendiente. Consulta su resultado antes de continuar.')
      }
      if (mode === 'recover') {
        if (!stored) throw new Error('No hay una reposición pendiente en este navegador.')
        sent = stored
        const result = await recoverRewardReplenishment(businessId, stored.quantity, stored.key)
        if (!result) {
          setError('Aún no encontramos una confirmación. Conserva la misma solicitud. Puedes reintentar cuando el negocio permita reposiciones.')
          return
        }
      } else {
        if (!canReplenish) throw new Error('El negocio no permite nuevas reposiciones.')
        const amount = stored?.quantity ?? Number(quantity)
        if (!Number.isInteger(amount) || amount <= 0 || amount > 2147483647) throw new Error('Ingresa una cantidad entera positiva.')
        const request = stored ?? { key: crypto.randomUUID(), quantity: amount }
        localStorage.setItem(storageKey, JSON.stringify(request))
        setPending(request)
        setQuantity(String(request.quantity))
        sent = request
        fresh = !stored
        await replenishInitialReward(businessId, request.quantity, request.key)
      }
      const latest = readReplenishment(storageKey)
      const confirmedKey = sent?.key
      // Do not delete a different request created by another tab.
      if (latest && latest.key === confirmedKey) localStorage.removeItem(storageKey)
      setPending(readReplenishment(storageKey))
      setQuantity('')
      setMessage('Reposición confirmada. Consulta el inventario actualizado.')
      dialog.current?.close()
      await onSaved()
    } catch (e) {
      // A definitive input rejection of a new request is safe to correct; never discard a previously uncertain request.
      if (fresh && sent && isDefinitiveInputError(e)) {
        try {
          if (readReplenishment(storageKey)?.key === sent.key) localStorage.removeItem(storageKey)
          setPending(readReplenishment(storageKey))
        } catch { /* Preserve the original error and avoid another write. */ }
      }
      setError(e instanceof Error ? e.message : 'No pudimos confirmar la reposición. Conserva la misma solicitud.')
    } finally { busy.current = false; setSaving(false); controls.endOperation() }
  }

  if (!canReplenish && !pending && !initial.error) return null
  return <section className="min-w-0">
    <button ref={trigger} className={primaryButtonClassName+' w-full gap-2'} type="button" disabled={controls.operating} onClick={open}><Icon name="plus" /><span className="text-sm font-bold">{pending ? 'Reposición pendiente' : 'Reponer premios'}</span></button>
    {message && <p role="status" className="mt-1 text-xs text-emerald-800">{message}</p>}
    <dialog ref={dialog} aria-labelledby="inventory-title" onCancel={event => { if (saving) event.preventDefault() }} onClose={() => { if (visible) trigger.current?.focus() }} className="fixed inset-x-0 top-auto bottom-0 mx-auto my-0 max-h-[calc(100dvh_-_1rem)] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-[25px] border-0 bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-xl backdrop:bg-fidelia-dark/60">
      <div className="mx-auto mb-3 h-1 w-9 rounded-full bg-fidelia-line" aria-hidden="true"/><div className="flex items-center justify-between gap-2"><h2 id="inventory-title" className="text-lg font-bold">{pending ? 'Reposición pendiente' : 'Reponer premios'}</h2><button type="button" aria-label="Cerrar reposición" disabled={saving} className="grid size-11 place-items-center rounded-lg text-slate-600" onClick={() => dialog.current?.close()}><Icon name="close" /></button></div>
      <form onSubmit={event => { event.preventDefault(); void execute('submit') }} className="space-y-3">
        {error && <Alert tone="error">{error}</Alert>}
        {pending && <Alert tone="warning">Hay una solicitud de {pending.quantity} unidades sin confirmar. Consulta su resultado o reintenta la misma solicitud, sin duplicar el incremento.</Alert>}
        {!pending && canReplenish && <fieldset disabled={saving || controls.operating} className="min-w-0 space-y-2"><legend className="text-sm font-semibold">¿Cuántos premios vas a agregar?</legend><div className="grid grid-cols-4 gap-2">{[5,10,20,50].map(n=><button key={n} type="button" aria-pressed={!customQuantity && quantity===String(n)} className={'min-h-12 rounded-xl border font-bold '+(!customQuantity && quantity===String(n)?'border-fidelia-brand bg-fidelia-brand text-white':'border-fidelia-line text-fidelia-brand')} onClick={()=>{setQuantity(String(n));setCustomQuantity(false)}}>+{n}</button>)}</div><button type="button" aria-expanded={customQuantity} className="min-h-11 text-sm font-semibold text-fidelia-brand underline" onClick={()=>{setCustomQuantity(!customQuantity);setQuantity('')}}>Otra cantidad</button>{customQuantity && <FormField label="Cantidad personalizada"><input className={inputClassName} type="number" inputMode="numeric" min={1} max={2147483647} step={1} required value={quantity} onChange={e=>setQuantity(e.target.value)} /></FormField>}</fieldset>}
        {pending && <p className="rounded-xl bg-fidelia-mint p-3 text-sm font-semibold">Cantidad pendiente: {pending.quantity}</p>}
        {pending && <button className={secondaryButtonClassName + ' w-full'} type="button" disabled={saving || controls.operating} onClick={() => void execute('recover')}>Consultar resultado</button>}
        {canReplenish && <button className={primaryButtonClassName + ' w-full'} type="submit" disabled={saving || controls.operating || (!pending && (!Number.isInteger(Number(quantity)) || Number(quantity)<=0 || Number(quantity)>2147483647))}>{saving ? 'Confirmando…' : pending ? 'Reintentar misma reposición' : 'Agregar premios'}</button>}
      </form>
    </dialog>
  </section>
}

type InvitationAction = 'replace' | 'revoke'

const invitationActionClass = 'inline-flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-xl bg-emerald-50 px-1 py-2 text-center text-xs font-semibold text-emerald-900 hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-40'

function InvitationActionButton({ icon, label, onClick, disabled = false }: { icon: IconName; label: string; onClick: () => void; disabled?: boolean }) {
  return <button type="button" className={invitationActionClass} disabled={disabled} onClick={onClick}><Icon name={icon} className="size-6" /><span>{label}</span></button>
}

function JoinCodeSection({ businessId, businessName, joinCode, hasActiveCode, onSaved, controls, visible }: { visible: boolean; businessId: string; businessName: string; joinCode: BusinessSetup['join_code']; hasActiveCode?: boolean; onSaved: () => Promise<void>; controls: PanelControls }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { if (!visible && dialog.current?.open) dialog.current.close() }, [visible])
  const confirmationHeading = useRef<HTMLHeadingElement>(null)
  const manageAccess = useRef<HTMLButtonElement>(null)
  const hadConfirmation = useRef(false)
  const [confirmation, setConfirmation] = useState<InvitationAction | null>(null)
  const [issued, setIssued] = useState<JoinCodeResult | null>(null)
  const [qr, setQr] = useState<{ url: string; image: string | null } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [working, setWorking] = useState(false)
  const busy = useRef(false)
  const token = joinCode?.qr_token ?? null
  const manualCode = joinCode?.manual_code ?? (issued?.qr_token === token ? issued.manual_code : null)
  const mayHaveAccess = !!token || hasActiveCode !== false
  const url = token ? window.location.origin + '/unirse/' + businessId + '?qr=' + encodeURIComponent(token) : null
  const manualUrl = window.location.origin + '/unirse/' + businessId
  const image = qr?.url === url ? qr.image : null
  const disabled = working || controls.operating

  useEffect(() => {
    if (!url) return
    let active = true
    QRCode.toDataURL(url, { margin: 4, width: 480, errorCorrectionLevel: 'M' })
      .then(value => { if (active) setQr({ url, image: value }) })
      .catch(() => { if (active) setQr({ url, image: null }) })
    return () => { active = false }
  }, [url])

  useEffect(() => {
    if (confirmation) {
      hadConfirmation.current = true
      confirmationHeading.current?.focus()
    } else if (hadConfirmation.current) {
      hadConfirmation.current = false
      if (dialog.current?.open) manageAccess.current?.focus()
    }
  }, [confirmation])

  async function changeCode(action: InvitationAction) {
    if (busy.current || controls.operating) return
    if (!controls.beginOperation()) return
    busy.current = true
    setWorking(true)
    setConfirmation(null)
    setError(null)
    setMessage(null)
    setIssued(null)
    try {
      if (action === 'revoke') {
        await revokeBusinessJoinCode(businessId)
        setMessage('Acceso revocado.')
      } else {
        const result = await regenerateBusinessJoinCode(businessId)
        setIssued(result)
        setMessage('Acceso listo para compartir.')
      }
      await onSaved()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pudimos cambiar el acceso. Actualiza el estado antes de reintentar.')
      await onSaved()
    } finally {
      busy.current = false
      setWorking(false)
      controls.endOperation()
    }
  }

  function requestReplacement() {
    if (disabled) return
    if (mayHaveAccess) setConfirmation('replace')
    else void changeCode('replace')
  }

  async function copy(value: string, feedback = 'Copiado.') {
    try {
      await navigator.clipboard.writeText(value)
      setMessage(feedback)
    } catch {
      setMessage('No se pudo copiar. Puedes seleccionar el código o abrir Ver enlaces.')
    }
  }

  async function share(value: string, code?: string) {
    const text = code ? 'Obtén tu tarjeta digital. Código: ' + code : 'Obtén tu tarjeta digital.'
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: businessName, text, url: value })
        return
      } catch (e) {
        if (e instanceof Error && e.name === 'AbortError') return
      }
    }
    await copy(code ? value + '\nCódigo: ' + code : value, 'Enlace copiado para compartir.')
  }

  function printQr() {
    if (!image) return
    try { window.print() }
    catch { setMessage('No se pudo abrir la impresión. Descarga el QR como imagen.') }
  }

  return <section className="min-w-0">
    <button type="button" className="flex min-h-28 w-full flex-col items-center justify-center gap-1 rounded-2xl border border-emerald-200 bg-white p-3 text-center text-emerald-800 hover:bg-emerald-50 disabled:opacity-50" disabled={controls.operating} onClick={() => { setConfirmation(null); dialog.current?.showModal() }}><Icon name="qr" className="size-7" /><span className="text-sm font-bold">Invitar clientes</span></button>
    <dialog ref={dialog} data-invitation-dialog aria-labelledby="invite-title" onCancel={event => {
      if (working) event.preventDefault()
      else if (confirmation) { event.preventDefault(); setConfirmation(null) }
    }} onClose={() => setConfirmation(null)} className="fixed inset-0 m-auto max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-xl backdrop:bg-slate-950/40 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 id="invite-title" className="flex items-center gap-2 text-lg font-bold"><Icon name="qr" className="size-6 text-emerald-800" />Invitar clientes</h2>
        <button type="button" aria-label="Cerrar invitaciones" disabled={working} className="grid size-11 shrink-0 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-50" onClick={() => dialog.current?.close()}><Icon name="close" /></button>
      </div>
      {confirmation ? <div className="space-y-3">
        <div className="flex items-start gap-3 rounded-xl bg-amber-50 p-3 text-amber-950">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-amber-100"><Icon name="alert" className="size-6" /></span>
          <div className="min-w-0">
            <h3 ref={confirmationHeading} tabIndex={-1} className="text-base font-bold outline-none">{confirmation === 'revoke' ? '¿Revocar el acceso?' : '¿Reemplazar el acceso?'}</h3>
            <p className="mt-1 text-sm">{confirmation === 'revoke' ? 'El QR y el código actuales dejarán de funcionar. Podrás generar otro cuando lo necesites.' : 'Se generará un nuevo QR y código. El acceso anterior, incluso si ya lo imprimiste, dejará de funcionar.'}</p>
            <p className="mt-2 text-xs font-semibold">Los clientes ya afiliados conservarán su tarjeta.</p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2">
          <button type="button" className={secondaryButtonClassName} onClick={() => setConfirmation(null)}>Cancelar</button>
          <button type="button" disabled={disabled} className={confirmation === 'revoke' ? 'inline-flex min-h-11 items-center justify-center rounded-lg bg-red-700 px-3 py-2 text-sm font-bold text-white hover:bg-red-800 disabled:opacity-50' : primaryButtonClassName} onClick={() => void changeCode(confirmation)}>{confirmation === 'revoke' ? 'Revocar acceso' : 'Reemplazar acceso'}</button>
        </div>
      </div> : <div className="space-y-3">
        {error && <Alert tone="error">{error}</Alert>}
        {message && <p role="status" className="rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-700">{message}</p>}
        {working ? <div className="py-6 text-center"><LoadingMessage>Actualizando acceso…</LoadingMessage></div> : url ? <>
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:items-start">
            <div className="min-w-0 space-y-2">
              <div className="rounded-xl border border-slate-200 bg-white p-2 text-center">
                {image ? <img className="mx-auto size-48 max-w-full object-contain" src={image} alt={'QR para obtener una tarjeta de ' + businessName} width={192} height={192} /> : qr?.url === url ? <Alert tone="warning">No pudimos dibujar el QR. Comparte el enlace.</Alert> : <div className="py-10"><LoadingMessage>Preparando QR…</LoadingMessage></div>}
                <p className="text-xs font-semibold text-slate-600">Escanea y obtén tu tarjeta</p>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                <InvitationActionButton icon="printer" label="Imprimir" disabled={!image || disabled} onClick={printQr} />
                {image && !disabled ? <a className={invitationActionClass} href={image} download="qr-fidelizacion.png"><Icon name="download" className="size-6" /><span>Descargar</span></a> : <InvitationActionButton icon="download" label="Descargar" disabled onClick={() => undefined} />}
                <InvitationActionButton icon="share" label="Compartir" disabled={disabled} onClick={() => void share(url)} />
                <InvitationActionButton icon="copy" label="Copiar" disabled={disabled} onClick={() => void copy(url, 'Enlace copiado.')} />
              </div>
            </div>
            <div className="min-w-0 space-y-3">
              <section className="rounded-xl border border-emerald-100 bg-emerald-50 p-3">
                <h3 className="flex items-center gap-2 text-sm font-bold text-emerald-950"><Icon name="link" />Código manual</h3>
                <p className="mt-1 text-xs text-emerald-900">Si el cliente no puede escanear, comparte el enlace del negocio y este código.</p>
                {manualCode ? <>
                  <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-1.5">
                    <p className="select-all font-mono text-2xl font-bold tracking-wider text-emerald-950">{manualCode}</p>
                    <button type="button" aria-label="Copiar código manual" title="Copiar código" className="grid size-11 shrink-0 place-items-center rounded-lg text-emerald-800 hover:bg-emerald-50 disabled:opacity-40" disabled={disabled} onClick={() => void copy(manualCode, 'Código copiado.')}><Icon name="copy" /></button>
                  </div>
                  <button type="button" className="mt-2 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-emerald-200 bg-white px-2 text-sm font-bold text-emerald-900 hover:bg-emerald-100 disabled:opacity-40" disabled={disabled} onClick={() => void share(manualUrl, manualCode)}><Icon name="share" />Compartir código</button>
                </> : <p className="mt-2 text-xs text-slate-700">Este código anterior no es recuperable. Si lo guardaste, aún funciona. Reemplaza el acceso solo si necesitas uno nuevo.</p>}
              </section>
              <details className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm">
                <summary className="cursor-pointer py-2 font-semibold text-slate-700">Ver enlaces</summary>
                <div className="space-y-2 pb-2">
                  <p className="text-xs font-semibold text-slate-700">Acceso directo</p>
                  <p className="select-all break-all text-xs text-slate-600">{url}</p>
                  <button type="button" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-emerald-800" disabled={disabled} onClick={() => void copy(url, 'Enlace copiado.')}><Icon name="copy" />Copiar enlace</button>
                  <p className="text-xs font-semibold text-slate-700">Para ingresar código manual</p>
                  <p className="select-all break-all text-xs text-slate-600">{manualUrl}</p>
                  <button type="button" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-emerald-800" disabled={disabled} onClick={() => void copy(manualUrl, 'Enlace manual copiado.')}><Icon name="copy" />Copiar enlace manual</button>
                </div>
              </details>
            </div>
          </div>
          <p className="text-center text-xs text-slate-500">Tu acceso permanece vigente hasta que lo reemplaces o revoques.</p>
        </> : <div className="space-y-2 rounded-xl bg-slate-50 p-4 text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-full bg-emerald-100 text-emerald-800"><Icon name="qr" className="size-8" /></span>
          <h3 className="font-bold">{mayHaveAccess ? 'No hay un QR recuperable' : 'Genera tu acceso'}</h3>
          <p className="text-sm text-slate-600">{mayHaveAccess ? 'Si tienes un acceso anterior, continúa vigente hasta que lo reemplaces o revoques.' : 'Crea el QR y el código manual para que tus clientes obtengan su tarjeta.'}</p>
          <button ref={!mayHaveAccess ? manageAccess : undefined} type="button" className={primaryButtonClassName + ' w-full'} disabled={disabled} onClick={requestReplacement}>{mayHaveAccess ? 'Generar nuevo acceso' : 'Generar acceso'}</button>
        </div>}
        {!working && mayHaveAccess && <details className="rounded-xl border border-slate-200 px-3 py-1.5">
          <summary className="cursor-pointer py-2 text-sm font-semibold text-slate-700">Gestionar acceso</summary>
          <div className="grid grid-cols-1 gap-2 pb-2 min-[360px]:grid-cols-2">
            {url && <button ref={manageAccess} type="button" className={secondaryButtonClassName + ' gap-1.5 px-2'} disabled={disabled} onClick={requestReplacement}><Icon name="refresh" />Reemplazar</button>}
            <button ref={!url ? manageAccess : undefined} type="button" className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-white px-2 py-2 text-sm font-semibold text-red-800 hover:bg-red-50 disabled:opacity-50" disabled={disabled} onClick={() => setConfirmation('revoke')}><Icon name="trash" />Revocar</button>
          </div>
        </details>}
      </div>}
    </dialog>
    {image && url && !confirmation && !working && createPortal(
      <div data-invitation-print-sheet className="hidden">
        <p className="invitation-print-brand">FIDELIA</p>
        <h1>{businessName}</h1>
        <img src={image} alt={'QR de incorporación de ' + businessName} width={480} height={480} />
        <p>Escanea el QR y obtén tu tarjeta digital.</p>
      </div>, document.body
    )}
  </section>
}
