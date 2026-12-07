import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { BottomSheet } from '../../components/BottomSheet'
import { secondaryButtonClassName } from '../../components/ui'
import { Icon } from '../../components/Icon'
import { getMyStampCard } from '../../integrations/supabase/rpc'
import type { StampCard } from '../../integrations/supabase/rpc'
import type { EnrollmentSummary } from '../../integrations/supabase/types'

export function StampCardProgress({ card }: { card: EnrollmentSummary }) {
  const { business_id: businessId, enrollment_id: enrollmentId, reward } = card
  const [data, setData] = useState<StampCard | null>(null)
  const [qr, setQr] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [qrError, setQrError] = useState(false)
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    let active = true
    getMyStampCard(businessId).then(value => {
      if (value.enrollment_id !== enrollmentId || !Number.isSafeInteger(value.balance) || value.balance < 0) throw new Error('Tarjeta no válida')
      if (active) { setData(value); setError(''); setQr(''); setQrError(false) }
      return QRCode.toDataURL('fideliza:customer:'+value.qr_token, {width:320, margin:4, errorCorrectionLevel:'M'}).then(image => {
        if (active) setQr(image)
      }).catch(() => { if (active) setQrError(true) })
    }).catch(() => { if (active) { setData(null); setQr(''); setError('No pudimos actualizar tus sellos.'); setShow(false) } })
    return () => { active = false }
  }, [businessId, enrollmentId, revision])
  useEffect(() => {
    const refresh = () => { if (document.visibilityState === 'visible') setRevision(n => n+1) }
    document.addEventListener('visibilitychange', refresh)
    return () => document.removeEventListener('visibilitychange', refresh)
  }, [])

  const balance = data?.balance ?? null
  const validGoal = reward && Number.isSafeInteger(reward.cost) && reward.cost > 0
  const percent = balance !== null && validGoal ? Math.min(100, Math.floor(balance / reward.cost * 100)) : null
  return <>
    <article className="space-y-3 rounded-2xl bg-fidelia-brand p-4 text-white">
      <div className="flex items-center justify-between gap-2">
        <div><p className="text-xs font-bold uppercase tracking-wide text-fidelia-mint">Tu saldo</p><p aria-live="polite" className="mt-1 break-words text-3xl font-bold">{balance === null ? error ? 'No disponible' : 'Consultando…' : balance+' '+(balance===1?'sello':'sellos')}</p></div>
        <button type="button" className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/10 focus-visible:outline-2" aria-label="Actualizar sellos" onClick={() => setRevision(n => n+1)}><Icon name="refresh"/></button>
      </div>
      {error && <p role="alert" className="text-sm text-amber-100">{error}</p>}
      <p className="text-sm text-fidelia-mint">Muestra tu código en caja para recibir sellos por compras válidas.</p>
      <button type="button" disabled={!data} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-fidelia-gold px-3 py-2 font-bold text-fidelia-dark disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white" onClick={() => setShow(true)}><Icon name="qr"/>Mostrar mi código</button>
    </article>
    <section className="space-y-2" aria-label="Recompensa">
      <h2 className="font-bold">Tu recompensa</h2>
      {reward ? <article className="space-y-3 rounded-2xl border border-fidelia-line bg-white p-3">
        <div className="flex items-center gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-xl bg-fidelia-mint text-fidelia-brand"><Icon name="gift" className="size-6"/></span><div className="min-w-0"><h3 className="break-words font-bold">{reward.name}</h3><p className="text-sm text-fidelia-muted">{reward.cost} {reward.cost===1?'sello necesario':'sellos necesarios'}</p></div></div>
        {percent !== null && <><div role="progressbar" aria-label="Progreso hacia el premio" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="h-2 overflow-hidden rounded-full bg-fidelia-line"><div className="h-full rounded-full bg-fidelia-brand" style={{width:percent+'%'}}/></div><p className="text-sm font-semibold text-fidelia-brand">{balance! >= reward.cost ? '¡Meta alcanzada!' : 'Te faltan '+(reward.cost-balance!)+' sellos.'}</p>{balance! > reward.cost && <p className="text-xs text-fidelia-muted">Conservas {balance!-reward.cost} sellos adicionales.</p>}</>}
        {!reward.available && <p className="text-sm text-fidelia-muted">Premio agotado por ahora.</p>}
        <p className="text-xs text-fidelia-muted">Los canjes aún no están disponibles.</p>
      </article> : <p className="rounded-xl border border-fidelia-line bg-white p-3 text-sm text-fidelia-muted">No hay recompensas disponibles por ahora.</p>}
    </section>
    {data && <BottomSheet open={show} title="Tu código personal" onClose={() => setShow(false)}><div className="space-y-3 text-center"><p className="break-words font-bold">{card.business_name}</p><p className="text-sm text-fidelia-muted">Muéstralo en caja para recibir tus sellos.</p>{qr ? <img src={qr} alt="QR de identificación de tu tarjeta" className="mx-auto aspect-square w-full max-w-[200px] shrink-0"/> : <p role="status" className="text-sm text-fidelia-muted">{qrError?'No pudimos generar el QR. Usa el código manual.':'Preparando QR…'}</p>}<p className="text-xs text-fidelia-muted">Código manual</p><p className="text-2xl font-bold tracking-[.2em]">{data.manual_code}</p><button type="button" className={secondaryButtonClassName+' w-full'} onClick={() => setShow(false)}>Listo</button></div></BottomSheet>}
  </>
}
