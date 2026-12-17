import { useRef, useState } from 'react'
import { Camera, ImageOff, LoaderCircle, RefreshCw, Sparkles, Trash2, X } from 'lucide-react'
import { Modal } from '../ui/Modal'
import { downscaleImage, putFile } from '../../lib/files'
import { useFile } from '../../lib/useFile'
import { samplePhotoSvg } from '../../lib/samplePhotos'

/** Thumbnail of a stored photo; click to enlarge. */
export function PhotoThumb({ fileId, size = 96, label = 'Photo' }: { fileId: string; size?: number; label?: string }) {
  const { loading, url, missing } = useFile(fileId)
  const [open, setOpen] = useState(false)
  const box = { width: size, height: size }
  if (loading)
    return (
      <span style={box} className="flex items-center justify-center rounded-lg border border-line bg-page">
        <LoaderCircle size={18} className="animate-spin text-navy" />
      </span>
    )
  if (missing || !url)
    return (
      <span style={box} className="flex flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-line bg-page text-[0.6875rem] text-muted">
        <ImageOff size={18} /> Not available
      </span>
    )
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} style={box} className="overflow-hidden rounded-lg border border-line bg-white hover:ring-2 hover:ring-navy/30" aria-label={`Open ${label}`}>
        <img src={url} alt={label} className="h-full w-full object-cover" />
      </button>
      {open && (
        <Modal open onClose={() => setOpen(false)} title={label} icon={<Camera size={20} />} size="lg">
          <img src={url} alt={label} className="mx-auto max-h-[70vh] rounded-lg" />
        </Modal>
      )}
    </>
  )
}

/**
 * Photo answer for a checklist item. On phones `capture` opens the rear camera directly.
 * Images are downscaled (max 1280 px JPEG) and stored in IndexedDB; the answer value is the file id.
 */
export function PhotoAnswer({
  value,
  onChange,
  onStored,
  invalid,
}: {
  value: string
  onChange: (fileId: string) => void
  /** Reports every file id written, so the caller can delete unused ones on cancel. */
  onStored?: (fileId: string) => void
  invalid?: boolean
}) {
  const ref = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const pick = async (file?: File) => {
    if (!file) return
    setError('')
    if (!file.type.startsWith('image/')) return setError('Please choose an image (JPG or PNG).')
    if (file.size > 15 * 1024 * 1024) return setError('Image is larger than 15 MB.')
    setBusy(true)
    try {
      const id = await putFile(await downscaleImage(file))
      onStored?.(id)
      onChange(id)
    } catch (e) {
      setError('Could not read the photo: ' + String(e instanceof Error ? e.message : e))
    } finally {
      setBusy(false)
      if (ref.current) ref.current.value = ''
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <input ref={ref} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
      {value ? (
        <>
          <PhotoThumb fileId={value} size={84} />
          <div className="flex flex-col gap-1.5">
            <button type="button" onClick={() => ref.current?.click()} disabled={busy} className="inline-flex items-center gap-1.5 text-[0.875rem] text-navy hover:underline">
              <RefreshCw size={14} /> Retake
            </button>
            <button type="button" onClick={() => onChange('')} disabled={busy} className="inline-flex items-center gap-1.5 text-[0.875rem] text-[#C62828] hover:underline">
              <Trash2 size={14} /> Remove
            </button>
          </div>
        </>
      ) : (
        <button
          type="button"
          onClick={() => ref.current?.click()}
          disabled={busy}
          className={`inline-flex h-11 items-center gap-2 rounded-md border border-dashed px-4 text-[0.875rem] text-navy hover:bg-lavender ${invalid ? 'border-[#E53935]' : 'border-input'}`}
        >
          {busy ? <LoaderCircle size={17} className="animate-spin" /> : <Camera size={17} />}
          {busy ? 'Saving photo…' : 'Take / upload photo'}
        </button>
      )}
      {error && <span className="w-full text-[0.8125rem] text-[#D32F2F]">{error}</span>}
    </div>
  )
}

/**
 * Proof photos for one checklist item (up to `max`). Take or upload a photo (rear camera on phones),
 * or "Use sample photo" in the demo when there is no camera. Values are stored file ids.
 */
export function ProofPhotos({
  value,
  onChange,
  onStored,
  max,
  question,
  invalid,
}: {
  value: string[]
  onChange: (ids: string[]) => void
  onStored?: (fileId: string) => void
  max: number
  question: string
  invalid?: boolean
}) {
  const ref = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const latest = useRef(value)
  latest.current = value
  const short = question.length > 60 ? question.slice(0, 57) + '…' : question

  const store = async (make: () => Promise<string>) => {
    setError('')
    setBusy(true)
    try {
      const id = await putFile(await make())
      onStored?.(id)
      onChange([...latest.current, id])
    } catch (e) {
      setError('Could not save the photo: ' + String(e instanceof Error ? e.message : e))
    } finally {
      setBusy(false)
      if (ref.current) ref.current.value = ''
    }
  }
  const pick = (file?: File) => {
    if (!file) return
    if (!file.type.startsWith('image/')) return setError('Please choose an image (JPG or PNG).')
    if (file.size > 15 * 1024 * 1024) return setError('Image is larger than 15 MB.')
    store(() => downscaleImage(file))
  }
  const chip = 'inline-flex h-[2.5rem] items-center gap-1.5 rounded-md border border-dashed px-3 text-[0.8125rem] disabled:opacity-50'

  return (
    <div className="flex flex-wrap items-center gap-2.5" role="group" aria-label={`Proof photos: ${short}`}>
      <input ref={ref} type="file" accept="image/*" capture="environment" className="hidden" aria-label={`Proof photo file: ${short}`} onChange={(e) => pick(e.target.files?.[0])} />
      {value.map((id, i) => (
        <span key={id} className="relative">
          <PhotoThumb fileId={id} size={64} label={`Proof photo ${i + 1}: ${short}`} />
          <button
            type="button"
            onClick={() => onChange(value.filter((x) => x !== id))}
            aria-label={`Remove proof photo ${i + 1}`}
            title="Remove photo"
            className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#C62828] text-white shadow"
          >
            <X size={12} strokeWidth={3} />
          </button>
        </span>
      ))}
      {value.length < max && (
        <>
          <button type="button" disabled={busy} onClick={() => ref.current?.click()} className={`${chip} text-navy hover:bg-lavender ${invalid ? 'border-[#E53935] bg-[#fff6f6]' : 'border-input'}`}>
            {busy ? <LoaderCircle size={15} className="animate-spin" /> : <Camera size={15} />} {value.length ? 'Add another' : 'Take / upload photo'}
          </button>
          <button
            type="button"
            disabled={busy}
            aria-label={`Use sample proof photo: ${short}`}
            onClick={() => store(async () => samplePhotoSvg(`Proof: ${question.length > 46 ? question.slice(0, 44) + '…' : question}`))}
            className={`${chip} border-[#c9b8ef] bg-[#F7F3FF] text-[#5E35B1] hover:bg-[#EDE7F6]`}
          >
            <Sparkles size={15} /> Use sample photo
          </button>
        </>
      )}
      <span className="text-[0.75rem] text-muted">
        {value.length}/{max}
      </span>
      {error && <span className="w-full text-[0.8125rem] text-[#D32F2F]">{error}</span>}
    </div>
  )
}
