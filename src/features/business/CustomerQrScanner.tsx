import { useEffect, useRef, useState } from 'react'
import { Alert, secondaryButtonClassName } from '../../components/ui'

export function CustomerQrScanner({ onRead, onClose }: { onRead: (code: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let alive = true
    let stream: MediaStream | undefined
    let frame = 0
    const stop = () => {
      cancelAnimationFrame(frame)
      stream?.getTracks().forEach(track => track.stop())
    }
    async function start() {
      try {
        const { default: decode } = await import('jsqr')
        if (!alive) return
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('Cámara no disponible')
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
        if (!alive || !video.current) { stop(); return }
        const element = video.current
        element.srcObject = stream
        await element.play()
        if (!alive) { stop(); return }
        const canvas = document.createElement('canvas')
        const ctx = canvas.getContext('2d', { willReadFrequently: true })
        if (!ctx) throw new Error('No se pudo abrir el lector')
        let last = 0
        const scan = (time: number) => {
          if (!alive) return
          if (time - last >= 140 && element.readyState >= 2 && element.videoWidth) {
            last = time
            const scale = Math.min(1, 800 / element.videoWidth)
            canvas.width = Math.round(element.videoWidth * scale)
            canvas.height = Math.round(element.videoHeight * scale)
            ctx.drawImage(element, 0, 0, canvas.width, canvas.height)
            const data = ctx.getImageData(0, 0, canvas.width, canvas.height)
            const result = decode(data.data, data.width, data.height, { inversionAttempts: 'dontInvert' })
            const match = result?.data.match(/^fideliza:customer:([0-9a-f]{64})$/)
            if (match) { stop(); onRead(match[1]); return }
          }
          frame = requestAnimationFrame(scan)
        }
        frame = requestAnimationFrame(scan)
      } catch {
        stop()
        if (alive) setError('No pudimos acceder a la cámara. Revisa los permisos o utiliza el código manual.')
      }
    }
    void start()
    return () => { alive = false; stop() }
  }, [onRead])
  return <div className="space-y-3">
    {error ? <Alert tone="warning">{error}</Alert> : <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-slate-950">
      <video ref={video} muted playsInline autoPlay className="h-full w-full object-cover" />
      <div className="pointer-events-none absolute inset-[18%] rounded-2xl border-2 border-emerald-300 shadow-[0_0_0_100px_rgba(0,0,0,.25)]" />
      <p className="absolute inset-x-0 bottom-2 text-center text-xs font-medium text-white">Encuadra el QR de la tarjeta</p>
    </div>}
    <button type="button" className={secondaryButtonClassName+' w-full'} onClick={onClose}>Usar código manual</button>
  </div>
}
