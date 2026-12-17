import { useRef, useState } from 'react'
import { Camera, IdCard, ImagePlus, LoaderCircle, Sparkles, Trash2, UserRound } from 'lucide-react'
import { idCardSvg, samplePhotoSvg, vendorPersonSvg } from '../../lib/samplePhotos'
import type { CompletionPhoto, CompletionPhotoKind, VendorVerification } from '../../types'
import { Field, Input, Select } from '../ui/Field'
import { downscaleImage, putFile } from '../../lib/files'
import { uid } from '../../lib/ids'
import { now } from '../../lib/clock'
import { ID_TYPES, MAX_ID_PHOTOS, MAX_OTHER_PHOTOS } from '../../store/lifecycle'
import { PhotoThumb } from './Photo'

export const KIND_LABEL: Record<CompletionPhotoKind, string> = { vendor: 'Vendor photo', idCard: 'ID card', other: 'Other photo' }

const GROUPS: { kind: CompletionPhotoKind; title: string; hint: string; max: number; core: boolean; icon: typeof Camera }[] = [
  { kind: 'vendor', title: 'Vendor photo', hint: "A clear photo of the vendor's person who did the work", max: 1, core: true, icon: UserRound },
  { kind: 'idCard', title: 'ID card', hint: `Photo of the ID card (front, and back if needed; up to ${MAX_ID_PHOTOS})`, max: MAX_ID_PHOTOS, core: true, icon: IdCard },
  { kind: 'other', title: 'Other photos', hint: `Optional: gate pass, completed work, tools removed… (up to ${MAX_OTHER_PHOTOS})`, max: MAX_OTHER_PHOTOS, core: false, icon: ImagePlus },
]

const OTHER_SAMPLES = ['Work area after completion', 'Gate pass', 'Tools removed from site', 'Completed work close-up', 'Waste cleared', 'Equipment restored']

/** "Use sample photo" (demo): stores an illustrated sample image so the flow can continue without a camera. */
function SamplePhotoButton({ label, make, onStored }: { label: string; make: () => string; onStored: (fileId: string, caption?: string) => void }) {
  const [busy, setBusy] = useState(false)
  return (
    <button
      type="button"
      disabled={busy}
      aria-label={label}
      onClick={async () => {
        setBusy(true)
        try {
          onStored(await putFile(make()))
        } finally {
          setBusy(false)
        }
      }}
      className="flex h-[5.25rem] w-[5.25rem] flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-[#c9b8ef] bg-[#F7F3FF] px-1 text-center text-[0.75rem] leading-tight text-[#5E35B1] hover:bg-[#EDE7F6]"
    >
      {busy ? <LoaderCircle size={18} className="animate-spin" /> : <Sparkles size={18} />}
      Use sample photo
    </button>
  )
}

/** One "take photo" button that stores a downscaled image in IndexedDB. On phones it opens the rear camera. */
function AddPhoto({ label, invalid, onStored }: { label: string; invalid?: boolean; onStored: (fileId: string) => void }) {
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
      onStored(await putFile(await downscaleImage(file)))
    } catch (e) {
      setError('Could not read the photo: ' + String(e instanceof Error ? e.message : e))
    } finally {
      setBusy(false)
      if (ref.current) ref.current.value = ''
    }
  }
  return (
    <div className="flex flex-col gap-1">
      <input ref={ref} type="file" accept="image/*" capture="environment" className="hidden" aria-label={label} onChange={(e) => pick(e.target.files?.[0])} />
      <button
        type="button"
        onClick={() => ref.current?.click()}
        disabled={busy}
        className={`flex h-[5.25rem] w-[5.25rem] flex-col items-center justify-center gap-1 rounded-lg border border-dashed text-[0.75rem] text-navy hover:bg-lavender ${invalid ? 'border-[#E53935] bg-[#fff6f6]' : 'border-input'}`}
      >
        {busy ? <LoaderCircle size={20} className="animate-spin" /> : <Camera size={20} />}
        {busy ? 'Saving…' : 'Take photo'}
      </button>
      {error && <span className="max-w-[12rem] text-[0.75rem] text-[#D32F2F]">{error}</span>}
    </div>
  )
}

/** Vendor verification form for the work checklist: name, ID type/number and photos (vendor, ID card, others). */
export function VendorVerificationEditor({
  value,
  onChange,
  onStored,
  tried,
  photosRequired,
  companyName,
}: {
  value: VendorVerification
  onChange: (v: VendorVerification) => void
  /** Reports every stored file id so the caller can delete unused ones on cancel */
  onStored: (fileId: string) => void
  tried: boolean
  /** Vendor photo and ID card photo are mandatory (Setup switch; off by default for demos) */
  photosRequired: boolean
  /** Vendor company, drawn on the sample images */
  companyName: string
}) {
  // Photos are saved in the background, so always change the latest values (not the ones from when saving began).
  const latest = useRef(value)
  latest.current = value
  const commit = (change: Partial<VendorVerification>) => {
    latest.current = { ...latest.current, ...change }
    onChange(latest.current)
  }
  const photos = (k: CompletionPhotoKind) => value.photos.filter((p) => p.kind === k)
  const add = (kind: CompletionPhotoKind, fileId: string, caption?: string) => {
    onStored(fileId)
    const all = latest.current.photos
    if (all.filter((p) => p.kind === kind).length >= GROUPS.find((g) => g.kind === kind)!.max) return
    commit({ photos: [...all, { id: uid('cp_'), kind, fileId, caption, at: now() }] })
  }
  const person = value.personName.trim() || 'Vendor person'
  const sample = (kind: CompletionPhotoKind): (() => string) => {
    if (kind === 'vendor') return () => vendorPersonSvg(person, companyName)
    if (kind === 'idCard') return () => idCardSvg(person, companyName, value.idNumber?.trim() || 'VND-0000')
    const caption = OTHER_SAMPLES[photos('other').length % OTHER_SAMPLES.length]
    return () => samplePhotoSvg(`Sample photo: ${caption}`)
  }
  const update = (id: string, patch: Partial<CompletionPhoto>) => commit({ photos: latest.current.photos.map((p) => (p.id === id ? { ...p, ...patch } : p)) })
  const remove = (id: string) => commit({ photos: latest.current.photos.filter((p) => p.id !== id) })

  return (
    <div className="space-y-5">
      <div className="grid gap-x-6 gap-y-4 sm:grid-cols-3">
        <Field label="Vendor person's name" required error={tried && !value.personName.trim() ? 'This field is required' : undefined}>
          <Input value={value.personName} maxLength={60} invalid={tried && !value.personName.trim()} onChange={(e) => commit({ personName: e.target.value })} />
        </Field>
        <Field label="ID type" required error={tried && !value.idType ? 'This field is required' : undefined}>
          <Select value={value.idType} invalid={tried && !value.idType} options={ID_TYPES.map((t) => ({ value: t, label: t }))} onChange={(e) => commit({ idType: e.target.value })} />
        </Field>
        <Field label="ID number (optional)">
          <Input value={value.idNumber ?? ''} maxLength={30} placeholder="As printed on the card" onChange={(e) => commit({ idNumber: e.target.value })} />
        </Field>
      </div>

      {GROUPS.map((g) => {
        const list = photos(g.kind)
        const required = g.core && photosRequired
        const missing = tried && required && list.length === 0
        const Icon = g.icon
        return (
          <div key={g.kind} className="rounded-xl border border-line p-4">
            <div className="mb-1 flex items-center gap-2 text-[0.9375rem] font-semibold text-ink">
              <Icon size={17} className="text-navy" /> {g.title}
              {required ? <span className="text-[#E53935]">*</span> : <span className="text-[0.75rem] font-normal text-muted">(optional)</span>}
              <span className="ml-auto text-[0.75rem] font-normal text-muted">
                {list.length}/{g.max}
              </span>
            </div>
            <p className="mb-3 text-[0.8125rem] text-muted">{g.hint}</p>
            <div className="flex flex-wrap items-start gap-3">
              {list.map((p, i) => (
                <div key={p.id} className="flex w-[5.25rem] flex-col gap-1">
                  <PhotoThumb fileId={p.fileId} size={84} label={`${g.title} ${i + 1}`} />
                  {g.kind === 'other' && (
                    <input
                      className="w-full rounded border border-line px-1.5 py-0.5 text-[0.75rem]"
                      placeholder="Caption"
                      maxLength={40}
                      aria-label={`Caption for other photo ${i + 1}`}
                      value={p.caption ?? ''}
                      onChange={(e) => update(p.id, { caption: e.target.value })}
                    />
                  )}
                  <button type="button" onClick={() => remove(p.id)} className="inline-flex items-center gap-1 text-[0.75rem] text-[#C62828] hover:underline" aria-label={`Remove ${g.title} ${i + 1}`}>
                    <Trash2 size={12} /> Remove
                  </button>
                </div>
              ))}
              {list.length < g.max && (
                <>
                  <AddPhoto label={`Add ${g.title}`} invalid={missing} onStored={(id) => add(g.kind, id)} />
                  <SamplePhotoButton
                    label={`Use sample ${g.title}`}
                    make={sample(g.kind)}
                    onStored={(id) => add(g.kind, id, g.kind === 'other' ? OTHER_SAMPLES[list.length % OTHER_SAMPLES.length] : undefined)}
                  />
                </>
              )}
            </div>
            {missing && <div className="mt-2 text-[0.8125rem] text-[#D32F2F]">{g.title} is mandatory</div>}
          </div>
        )
      })}
    </div>
  )
}

/** Read-only view: name, ID and the photos grouped (permit page, Review & Close). */
export function VendorVerificationView({ v, size = 96 }: { v: VendorVerification; size?: number }) {
  return (
    <div className="space-y-3">
      <div className="grid gap-x-6 gap-y-1 text-[0.875rem] sm:grid-cols-3">
        <div>
          <span className="text-muted">Vendor person: </span>
          <span className="font-semibold text-ink">{v.personName}</span>
        </div>
        <div>
          <span className="text-muted">ID type: </span>
          <span className="text-ink">{v.idType}</span>
        </div>
        <div>
          <span className="text-muted">ID number: </span>
          <span className="text-ink">{v.idNumber || '-'}</span>
        </div>
      </div>
      <div className="flex flex-wrap gap-4">
        {v.photos.map((p, i) => (
          <figure key={p.id} className="flex flex-col items-start gap-1">
            <PhotoThumb fileId={p.fileId} size={size} label={p.caption ? `${KIND_LABEL[p.kind]}: ${p.caption}` : `${KIND_LABEL[p.kind]} ${i + 1}`} />
            <figcaption className="max-w-[8rem] text-[0.75rem] text-muted">
              <span className="font-semibold text-ink">{KIND_LABEL[p.kind]}</span>
              {p.caption ? ` · ${p.caption}` : ''}
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  )
}
