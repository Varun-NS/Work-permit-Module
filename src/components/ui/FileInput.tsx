import { useRef, useState } from 'react'
import { FileText, Image as ImageIcon, LoaderCircle, X } from 'lucide-react'
import type { Attachment } from '../../types'
import { ACCEPTED_DOC_TYPES, MAX_FILE_BYTES, fmtBytes, putFile, readAsDataUrl } from '../../lib/files'
import { uid } from '../../lib/ids'

/**
 * Document upload in the SoCampus style ("Choose File | No file chosen").
 * Files are stored in IndexedDB immediately; the attachment list holds only ids.
 */
export function FileInput({
  value,
  onChange,
  onStored,
  max = 5,
}: {
  value: Attachment[]
  onChange: (list: Attachment[]) => void
  /** Called with ids of files written to IndexedDB (so the caller can clean up on cancel). */
  onStored?: (fileIds: string[]) => void
  max?: number
}) {
  const ref = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const latest = useRef(value)
  latest.current = value

  const pick = async (files: FileList | null) => {
    if (!files?.length) return
    setError('')
    const list = [...files]
    if (value.length + list.length > max) return setError(`You can attach at most ${max} files.`)
    for (const f of list) {
      if (!ACCEPTED_DOC_TYPES.includes(f.type)) return setError(`"${f.name}" is not a PNG, JPG, JPEG or PDF file.`)
      if (f.size > MAX_FILE_BYTES) return setError(`"${f.name}" is ${fmtBytes(f.size)}; the limit is 2 MB per file.`)
    }
    setBusy(true)
    try {
      const added: Attachment[] = []
      for (const f of list) {
        const fileId = await putFile(await readAsDataUrl(f))
        added.push({ id: uid('a_'), name: f.name, mime: f.type, size: f.size, fileId })
      }
      onStored?.(added.map((a) => a.fileId))
      onChange([...latest.current, ...added])
    } catch (e) {
      setError('Could not store the file: ' + String(e))
    } finally {
      setBusy(false)
      if (ref.current) ref.current.value = ''
    }
  }

  return (
    <div>
      <div className="flex h-[2.875rem] items-center gap-3 rounded-md border border-input bg-white px-4">
        <button
          type="button"
          disabled={busy}
          onClick={() => ref.current?.click()}
          className="rounded border border-[#8a8a8a] bg-[#efefef] px-3 py-1 text-[0.9375rem] text-ink hover:bg-[#e3e3e3] disabled:opacity-60"
        >
          Choose File
        </button>
        <span className="truncate text-[0.9375rem] text-muted">
          {busy ? (
            <span className="inline-flex items-center gap-2">
              <LoaderCircle size={15} className="animate-spin" /> Uploading…
            </span>
          ) : value.length ? (
            `${value.length} file${value.length === 1 ? '' : 's'} attached`
          ) : (
            'No file chosen'
          )}
        </span>
        <input ref={ref} type="file" multiple accept=".png,.jpg,.jpeg,.pdf,image/png,image/jpeg,application/pdf" className="hidden" onChange={(e) => pick(e.target.files)} />
      </div>
      <div className="mt-1 text-[0.8125rem] text-[#E53935]/90">File formats accepted: PNG, JPG, JPEG & PDF (max 2 MB each)</div>
      {error && <div className="mt-1 text-[0.8125rem] text-[#D32F2F]">{error}</div>}
      {value.length > 0 && (
        <ul className="mt-3 space-y-2">
          {value.map((a) => (
            <li key={a.id} className="flex items-center gap-3 rounded-lg border border-line bg-page px-3 py-2 text-[0.875rem]">
              {a.mime === 'application/pdf' ? <FileText size={18} className="text-[#C62828]" /> : <ImageIcon size={18} className="text-navy" />}
              <span className="min-w-0 flex-1 truncate">{a.name}</span>
              <span className="text-muted">{fmtBytes(a.size)}</span>
              <button type="button" aria-label={`Remove ${a.name}`} onClick={() => onChange(value.filter((x) => x.id !== a.id))} className="rounded-full p-1 text-muted hover:bg-white hover:text-[#C62828]">
                <X size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
