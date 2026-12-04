import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { Alert, LoadingMessage, PageHeader, inputClassName, primaryButtonClassName, secondaryButtonClassName } from '../../components/ui'
import { getMyContext, listBusinessReviewQueue, reviewBusiness } from '../../integrations/supabase/rpc'
import type { MyContext, ReviewQueueItem } from '../../integrations/supabase/types'
import { useSession } from '../auth/session'

export function AdminReviewPage() {
  const state = useSession()
  return <AdminReviewPageContent key={state.session?.user.id ?? 'visitor'} {...state} />
}

function AdminReviewPageContent({ session, loading }: ReturnType<typeof useSession>) {
  const [context, setContext] = useState<MyContext | null>(null)
  const [items, setItems] = useState<ReviewQueueItem[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [reasons, setReasons] = useState<Record<string, string>>({})

  useEffect(() => {
    if (!session) {
      return
    }

    let active = true

    getMyContext()
      .then(async (value) => {
        if (!active || value.user_id !== session.user.id) {
          return
        }
        setContext(value)
        setError(null)
        if (value.is_platform_admin) {
          const queue = await listBusinessReviewQueue()
          if (active) {
            setItems(queue)
          }
        } else {
          setItems([])
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : 'No pudimos cargar la cola de revisión.')
        }
      })

    return () => {
      active = false
    }
  }, [session])

  async function handleDecision(item: ReviewQueueItem, decision: 'APPROVE' | 'REJECT') {
    if (busyId || !session || context?.user_id !== session.user.id || !context.is_platform_admin) return
    const reason = (reasons[item.business_id] ?? '').trim()

    if (decision === 'REJECT' && reason.length < 3) {
      setError('Para rechazar debes indicar un motivo de al menos 3 caracteres.')
      return
    }

    setBusyId(item.business_id)
    setError(null)
    setMessage(null)

    try {
      await reviewBusiness(item.business_id, decision, decision === 'REJECT' ? reason : null)
      setItems((current) => current?.filter((candidate) => candidate.business_id !== item.business_id) ?? null)
      setMessage(
        decision === 'APPROVE'
          ? `Se aprobó "${item.name}".`
          : `Se rechazó "${item.name}" con el motivo registrado.`,
      )
    } catch (reviewError) {
      setError(reviewError instanceof Error ? reviewError.message : 'No pudimos registrar la decisión.')
    } finally {
      setBusyId(null)
    }
  }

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
        <PageHeader eyebrow="Administración" title="Inicia sesión para continuar" />
        <Link className={`${primaryButtonClassName} mt-6`} to="/ingresar">
          Ingresar
        </Link>
      </section>
    )
  }

  if (context && !context.is_platform_admin) {
    return (
      <section className="mx-auto max-w-xl px-5 py-14 sm:px-8">
        <PageHeader eyebrow="Administración" title="Acceso restringido" />
        <Alert tone="error">Esta sección requiere un administrador de plataforma autorizado.</Alert>
      </section>
    )
  }

  return (
    <section className="mx-auto max-w-5xl space-y-6 px-5 py-14 sm:px-8">
      <PageHeader
        eyebrow="Administración"
        title="Revisión de negocios"
        description="Aprueba o rechaza solicitudes manualmente. Los posibles duplicados se advierten, pero no se bloquean automáticamente."
      />

      {error ? <Alert tone="error">{error}</Alert> : null}
      {message ? <Alert tone="success">{message}</Alert> : null}

      {!items && !error ? <LoadingMessage /> : null}

      {items && items.length === 0 ? <Alert tone="info">No hay solicitudes pendientes.</Alert> : null}

      {items && items.length > 0 ? (
        <ul className="space-y-4">
          {items.map((item) => (
            <li key={item.business_id} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold">{item.name}</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    {item.address} · {item.district}
                  </p>
                  <p className="mt-1 text-sm text-slate-600">RUC: {item.ruc ?? 'no registrado'}</p>
                  <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Enviado: {new Date(item.submitted_at).toLocaleString('es-PE')}
                  </p>
                </div>
                {item.possible_duplicate_count > 0 ? (
                  <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
                    {item.possible_duplicate_count} posible(s) duplicado(s)
                  </span>
                ) : (
                  <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-900">
                    Sin duplicados detectados
                  </span>
                )}
              </div>

              {item.possible_duplicate_count > 0 ? (
                <div className="mt-4">
                  <Alert tone="warning">
                    Existe al menos otro negocio con nombre, dirección y distrito similares. Verifica antes de
                    aprobar; si es un negocio legítimo, puedes continuar.
                  </Alert>
                </div>
              ) : null}

              <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
                <label className="block">
                  <span className="text-sm font-semibold text-slate-800">Motivo del rechazo (si aplica)</span>
                  <input
                    className={`${inputClassName} mt-2`}
                    type="text"
                    maxLength={300}
                    value={reasons[item.business_id] ?? ''}
                    onChange={(event) =>
                      setReasons((current) => ({ ...current, [item.business_id]: event.target.value }))
                    }
                  />
                </label>
                <button
                  className={primaryButtonClassName}
                  type="button"
                  disabled={busyId !== null}
                  onClick={() => handleDecision(item, 'APPROVE')}
                >
                  Aprobar
                </button>
                <button
                  className={secondaryButtonClassName}
                  type="button"
                  disabled={busyId !== null}
                  onClick={() => handleDecision(item, 'REJECT')}
                >
                  Rechazar
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}
