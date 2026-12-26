import { useEffect, useRef } from 'react'
import { Html5Qrcode } from 'html5-qrcode'

interface Props {
  onScan: (decodedText: string) => void
  onError?: () => void
}

export function QRScanner({ onScan, onError }: Props) {
  const detenidoRef = useRef(false)
  const contenedorId = 'qr-reader'

  // En refs para que un repintado de la página no apague y encienda la cámara
  const onScanRef = useRef(onScan)
  const onErrorRef = useRef(onError)
  useEffect(() => {
    onScanRef.current = onScan
    onErrorRef.current = onError
  })

  useEffect(() => {
    detenidoRef.current = false
    const scanner = new Html5Qrcode(contenedorId)

    const detenerSeguro = async () => {
      if (detenidoRef.current) return
      detenidoRef.current = true
      try {
        await scanner.stop()
      } catch {
        // Ya estaba detenida o nunca llegó a arrancar del todo — no pasa nada.
      }
    }

    scanner
      .start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: 220 },
        (decodedText) => {
          detenerSeguro().finally(() => onScanRef.current(decodedText))
        },
        () => {}
      )
      .catch((err) => {
        console.error('No se pudo iniciar la cámara', err)
        if (!detenidoRef.current) onErrorRef.current?.()
      })

    return () => {
      detenerSeguro()
    }
  }, [])

  return <div id={contenedorId} className="w-full max-w-sm mx-auto min-h-64 rounded-xl overflow-hidden bg-black/5" />
}