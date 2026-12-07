import { useEffect, useRef, useState } from 'react'
import { ScannerView } from '../../components/ScannerView'

const parseCustomerCode = (value: string) => value.match(/^fideliza:customer:([0-9a-f]{64})$/)?.[1] ?? null

export function CustomerQrScanner({ onRead, onClose, parse = parseCustomerCode, invitation = false }: { onRead: (code: string) => void; onClose: () => void; parse?: (value: string) => string | null; invitation?: boolean }) {
  const video = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState('')
  const [invalid, setInvalid] = useState(false)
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
        if (invitation && document.visibilityState === 'hidden') { onVisibility(); return }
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
          try {
            if (time - last >= 140 && element.readyState >= 2 && element.videoWidth) {
              last = time
              const scale = Math.min(1, 800 / element.videoWidth)
              canvas.width = Math.round(element.videoWidth * scale)
              canvas.height = Math.round(element.videoHeight * scale)
              ctx.drawImage(element, 0, 0, canvas.width, canvas.height)
              const data = ctx.getImageData(0, 0, canvas.width, canvas.height)
              const result = decode(data.data, data.width, data.height, { inversionAttempts: 'dontInvert' })
              if (result) {
                const code = parse(result.data)
                if (code) { stop(); onRead(code); return }
                if (invitation) setInvalid(true)
              }
            }
            frame = requestAnimationFrame(scan)
          } catch {
            alive = false
            stop()
            setError('No pudimos continuar la lectura. Vuelve a abrir la cámara o utiliza la alternativa manual.')
          }
        }
        frame = requestAnimationFrame(scan)
      } catch {
        stop()
        if (alive) setError('No pudimos acceder a la cámara. Revisa los permisos o utiliza el código manual.')
      }
    }
    function onVisibility() {
      if (invitation && document.visibilityState === 'hidden') {
        alive = false
        stop()
        setError('Cámara detenida. Vuelve a abrirla para escanear.')
      }
    }
    if (invitation) document.addEventListener('visibilitychange', onVisibility)
    void start()
    return () => { alive = false; stop(); document.removeEventListener('visibilitychange', onVisibility) }
  }, [onRead, parse, invitation])
  return <ScannerView error={error} onManual={onClose} invitation={invitation} invalid={invalid}><video ref={video} muted playsInline autoPlay className="h-full w-full object-cover" /></ScannerView>
}
