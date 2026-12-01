import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { create } from 'zustand'
import { CircleCheck, Keyboard, QrCode, RefreshCw, ScanQrCode, TriangleAlert } from 'lucide-react'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'
import { useStore } from '../../store/useStore'
import { useLookups } from '../../store/lookups'
import { nextDemoTag, type QrTag } from '../../data/qrTags'

/** Deterministic QR-looking pattern for a code (decoration only; the demo does not decode images). */
function QrGlyph({ code, size = 168 }: { code: string; size?: number }) {
  const n = 25
  const cells = useMemo(() => {
    let h = 2166136261
    for (const c of code) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
    const out: [number, number][] = []
    const finder = (x: number, y: number) => {
      const inBox = (ox: number, oy: number) => x >= ox && x < ox + 7 && y >= oy && y < oy + 7
      for (const [ox, oy] of [
        [0, 0],
        [n - 7, 0],
        [0, n - 7],
      ])
        if (inBox(ox, oy)) {
          const dx = x - ox
          const dy = y - oy
          return dx === 0 || dx === 6 || dy === 0 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4) ? 1 : 0
        }
      return -1
    }
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const f = finder(x, y)
        if (f === 1) out.push([x, y])
        else if (f === -1) {
          h = Math.imul(h ^ (x * 31 + y), 2654435761)
          if ((h >>> 13) & 1) out.push([x, y])
        }
      }
    return out
  }, [code])
  return (
    <svg width={size} height={size} viewBox={`-1 -1 ${n + 2} ${n + 2}`} className="rounded bg-white" aria-hidden>
      {cells.map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill="#111" />
      ))}
    </svg>
  )
}

type Phase = 'choose' | 'scanning' | 'found' | 'none'

/**
 * "Create Work Permit" chooser and simulated QR scanner (demo).
 * Choose → Enter manually, or Scan QR → camera view for ~2 s → the tag found → continue.
 */
export function QrScanModal({
  startWith = 'choose',
  onManual,
  onResult,
  onClose,
}: {
  startWith?: 'choose' | 'scanning'
  onManual?: () => void
  onResult: (tag: QrTag) => void
  onClose: () => void
}) {
  const masters = useStore((s) => s.masters)
  const L = useLookups()
  const [phase, setPhase] = useState<Phase>(startWith)
  const [tag, setTag] = useState<QrTag | null>(null)

  useEffect(() => {
    if (phase !== 'scanning') return
    const id = window.setTimeout(() => {
      const t = nextDemoTag(masters)
      setTag(t)
      setPhase(t ? 'found' : 'none')
    }, 1800)
    return () => window.clearTimeout(id)
  }, [phase, masters])

  const asset = tag ? L.asset(tag.assetId) : undefined
  const vendor = tag ? L.vendor(tag.vendorId) : undefined

  const footer =
    phase === 'found' ? (
      <>
        <Button variant="secondary" size="sm" icon={<RefreshCw size={15} />} onClick={() => setPhase('scanning')}>
          Scan again
        </Button>
        <Button size="sm" onClick={() => tag && onResult(tag)}>
          Continue
        </Button>
      </>
    ) : (
      <Button variant="secondary" size="sm" onClick={onClose}>
        Cancel
      </Button>
    )

  return (
    <Modal open onClose={onClose} title={phase === 'choose' ? 'Create Work Permit' : 'Scan Equipment QR'} icon={<ScanQrCode size={22} />} size="md" footer={footer}>
      {phase === 'choose' && (
        <div className="grid gap-4 sm:grid-cols-2">
          {[
            { key: 'manual', icon: Keyboard, title: 'Enter manually', text: 'Fill in every field of the permit yourself.', onClick: () => onManual?.() },
            {
              key: 'qr',
              icon: QrCode,
              title: 'Scan QR',
              text: 'Scan the QR sticker on the equipment. Equipment, location and vendor fill in automatically.',
              onClick: () => setPhase('scanning'),
            },
          ].map((o) => (
            <button
              key={o.key}
              type="button"
              onClick={o.onClick}
              className="group flex flex-col items-center gap-3 rounded-2xl border-2 border-line bg-white px-5 py-7 text-center transition hover:border-navy hover:bg-lavender"
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-lavender text-navy group-hover:bg-navy group-hover:text-white">
                <o.icon size={26} />
              </span>
              <span className="text-[1.0625rem] font-semibold text-ink">{o.title}</span>
              <span className="text-[0.8125rem] leading-snug text-muted">{o.text}</span>
            </button>
          ))}
        </div>
      )}

      {phase === 'scanning' && (
        <div className="flex flex-col items-center gap-4">
          <div className="relative flex h-[15rem] w-[15rem] items-center justify-center overflow-hidden rounded-2xl bg-[#1f2030]" aria-label="Camera view">
            <div className="opacity-60 blur-[0.5px]">
              <QrGlyph code="demo-camera" size={150} />
            </div>
            {/* corner brackets */}
            {['left-3 top-3 border-l-4 border-t-4', 'right-3 top-3 border-r-4 border-t-4', 'bottom-3 left-3 border-b-4 border-l-4', 'bottom-3 right-3 border-b-4 border-r-4'].map((c) => (
              <span key={c} className={`absolute h-8 w-8 rounded-sm border-white ${c}`} />
            ))}
            <span className="wp-scan-line absolute inset-x-6 h-0.5 bg-[#4ade80] shadow-[0_0_12px_#4ade80]" />
          </div>
          <p className="text-[0.9375rem] font-semibold text-ink">Scanning… point the camera at the QR sticker on the equipment</p>
          <p className="text-[0.8125rem] text-muted">Demo: a sample equipment sticker is scanned automatically.</p>
        </div>
      )}

      {phase === 'found' && tag && (
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="mx-auto shrink-0 rounded-xl border border-line p-2">
            <QrGlyph code={tag.code} size={132} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="mb-3 flex items-center gap-2 text-[1rem] font-semibold text-[#1B5E20]">
              <CircleCheck size={20} /> QR code detected
            </p>
            <dl className="grid grid-cols-[6.5rem_1fr] gap-x-3 gap-y-1.5 text-[0.875rem]">
              <dt className="text-muted">QR code</dt>
              <dd className="font-mono text-ink">{tag.code}</dd>
              <dt className="text-muted">Equipment</dt>
              <dd className="font-semibold text-ink">{asset ? `${asset.name} (${asset.category})` : '-'}</dd>
              <dt className="text-muted">Location</dt>
              <dd className="text-ink">{asset ? L.workLocation(asset.locationId) : '-'}</dd>
              <dt className="text-muted">Vendor</dt>
              <dd className="text-ink">{vendor?.name ?? '-'}</dd>
            </dl>
            <p className="mt-3 text-[0.8125rem] text-muted">Continue to open the form with these filled in. You enter the vendor contact person, mobile and the remaining details.</p>
          </div>
        </div>
      )}

      {phase === 'none' && (
        <div className="flex items-start gap-3 rounded-lg border border-[#f3d18a] bg-[#FFF8E6] px-4 py-3 text-[0.875rem] text-[#6b4d00]">
          <TriangleAlert size={18} className="mt-0.5 shrink-0" />
          No QR-tagged equipment is active in Setup, so nothing can be scanned. Use Enter manually.
        </div>
      )}
    </Modal>
  )
}

// ---- app-wide "Create Work Permit" entry point -------------------------------------------

const useChooser = create<{ open: boolean; set: (v: boolean) => void }>((set) => ({ open: false, set: (v) => set({ open: v }) }))

/** Starts creating a permit: shows Enter manually / Scan QR when the feature is on, otherwise opens the form. */
export function useStartCreate() {
  const navigate = useNavigate()
  const qr = useStore((s) => s.settings.features.qrCreate)
  return () => (qr ? useChooser.getState().set(true) : navigate('/work-permits/new'))
}

export function CreatePermitHost() {
  const open = useChooser((s) => s.open)
  const navigate = useNavigate()
  if (!open) return null
  const close = () => useChooser.getState().set(false)
  return (
    <QrScanModal
      onClose={close}
      onManual={() => {
        close()
        navigate('/work-permits/new')
      }}
      onResult={(tag) => {
        close()
        navigate(`/work-permits/new?qr=${encodeURIComponent(tag.code)}`)
      }}
    />
  )
}
