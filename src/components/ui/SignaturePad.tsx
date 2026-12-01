import { useEffect, useRef, useState } from 'react'
import SignaturePadLib from 'signature_pad'
import { Button } from './Button'

/**
 * Signature box (mouse, pen or finger). Emits a PNG data URL after each stroke, or null when cleared.
 * The canvas is resized to its container and the device pixel ratio so strokes stay sharp on phones.
 */
export function SignaturePad({ onChange, invalid, height = 170 }: { onChange: (dataUrl: string | null) => void; invalid?: boolean; height?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const padRef = useRef<SignaturePadLib | null>(null)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const [empty, setEmpty] = useState(true)

  useEffect(() => {
    const canvas = canvasRef.current!
    const pad = new SignaturePadLib(canvas, { backgroundColor: '#ffffff', penColor: '#1d2a6b', minWidth: 0.8, maxWidth: 2.4 })
    padRef.current = pad
    const resize = () => {
      const data = pad.toData()
      const ratio = Math.max(window.devicePixelRatio || 1, 1)
      canvas.width = canvas.offsetWidth * ratio
      canvas.height = canvas.offsetHeight * ratio
      canvas.getContext('2d')!.scale(ratio, ratio)
      pad.clear()
      pad.fromData(data)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)
    const end = () => {
      setEmpty(pad.isEmpty())
      onChangeRef.current(pad.isEmpty() ? null : pad.toDataURL('image/png'))
    }
    pad.addEventListener('endStroke', end)
    return () => {
      ro.disconnect()
      pad.removeEventListener('endStroke', end)
      pad.off()
    }
  }, [])

  return (
    <div>
      <div className={`relative overflow-hidden rounded-lg border-2 bg-white ${invalid ? 'border-[#E53935]' : 'border-input'}`}>
        <canvas ref={canvasRef} className="block w-full touch-none" style={{ height }} aria-label="Signature area" />
        {empty && (
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-[0.9375rem] text-[#a0a0b0]">Sign here</span>
        )}
      </div>
      <div className="mt-2 flex justify-center">
        <Button
          size="sm"
          onClick={() => {
            padRef.current?.clear()
            setEmpty(true)
            onChangeRef.current(null)
          }}
        >
          Clear
        </Button>
      </div>
    </div>
  )
}
