import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { BottomSheet } from '../../components/BottomSheet'
import { secondaryButtonClassName } from '../../components/ui'
import { getMyStampCard } from '../../integrations/supabase/rpc'
import type { StampCard } from '../../integrations/supabase/rpc'
import type { EnrollmentSummary } from '../../integrations/supabase/types'

type Result = { data: StampCard; image: string; imageError: boolean } | { error: true }

export function CustomerCodeSheet({ card, onClose }: { card: EnrollmentSummary; onClose: () => void }) {
  const [result, setResult] = useState<Result | null>(null)
  const [attempt, setAttempt] = useState(0)
  const { business_id, enrollment_id } = card
  useEffect(() => {
    let active = true
    async function load() {
      try {
        const data = await getMyStampCard(business_id)
        if (!active) return
        if (data.enrollment_id !== enrollment_id || !/^\d{6}$/.test(data.manual_code) || !data.qr_token) throw new Error('Identificación no disponible')
        let image = ''
        let imageError = false
        try {
          image = await QRCode.toDataURL('fideliza:customer:' + data.qr_token, { width: 320, margin: 4, errorCorrectionLevel: 'M' })
        } catch {
          imageError = true
        }
        if (active) setResult({ data, image, imageError })
      } catch {
        if (active) setResult({ error: true })
      }
    }
    void load()
    return () => { active = false }
  }, [business_id, enrollment_id, attempt])

  function retry() {
    setResult(null)
    setAttempt(n => n + 1)
  }

  return <BottomSheet open title="Mi código" onClose={onClose}>
    <div className="space-y-3 text-center">
      <h3 className="break-words font-bold">{card.business_name}</h3>
      <p className="text-sm text-fidelia-muted">Muéstralo en caja para recibir tus sellos.</p>
      {!result ? <p role="status" className="py-8 text-sm text-fidelia-muted">Consultando tu código…</p> : 'error' in result ? <>
        <p role="alert" className="text-sm text-fidelia-muted">No pudimos consultar tu código. Comprueba tu conexión e inténtalo nuevamente.</p>
        <button type="button" className={secondaryButtonClassName+' w-full'} onClick={retry}>Reintentar</button>
      </> : <>
        {result.image ? <img src={result.image} alt="QR de identificación de tu tarjeta" className="mx-auto aspect-square w-full max-w-[200px]"/> : <p role="status" className="text-sm text-fidelia-muted">{result.imageError ? 'No pudimos generar el QR. Usa el código manual.' : 'QR no disponible.'}</p>}
        <p className="text-xs text-fidelia-muted">Código manual</p>
        <p aria-label={result.data.manual_code.split('').join(' ')} className="text-3xl font-bold tabular-nums tracking-[.12em]">{result.data.manual_code.slice(0,3)} {result.data.manual_code.slice(3)}</p>
        {result.imageError && <button type="button" className={secondaryButtonClassName+' w-full'} onClick={retry}>Reintentar QR</button>}
      </>}
      <button type="button" className={secondaryButtonClassName+' w-full'} onClick={onClose}>Listo</button>
    </div>
  </BottomSheet>
}
