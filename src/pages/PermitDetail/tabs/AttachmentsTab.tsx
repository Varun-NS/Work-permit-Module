import { useEffect, useState } from 'react'
import { Download, Eye, FileText, Image as ImageIcon, LoaderCircle } from 'lucide-react'
import type { Attachment, WorkPermit } from '../../../types'
import { EmptyState } from '../../../components/ui/misc'
import { Modal } from '../../../components/ui/Modal'
import { toast } from '../../../components/ui/Toast'
import { fmtBytes, getFile } from '../../../lib/files'
import { useFile } from '../../../lib/useFile'

/** PDFs are shown through a blob URL (Chrome does not render data: URLs in frames reliably). */
function useBlobUrl(dataUrl?: string) {
  const [blobUrl, setBlobUrl] = useState<string>()
  useEffect(() => {
    if (!dataUrl) return
    let made: string | undefined
    fetch(dataUrl)
      .then((r) => r.blob())
      .then((b) => {
        made = URL.createObjectURL(b)
        setBlobUrl(made)
      })
      .catch(() => setBlobUrl(undefined))
    return () => {
      if (made) URL.revokeObjectURL(made)
    }
  }, [dataUrl])
  return blobUrl
}

function Preview({ a }: { a: Attachment }) {
  const { loading, url, missing } = useFile(a.fileId)
  const blobUrl = useBlobUrl(a.mime === 'application/pdf' ? url : undefined)
  if (loading)
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-muted">
        <LoaderCircle className="animate-spin text-navy" /> Loading…
      </div>
    )
  if (missing || !url) return <EmptyState title="File not available">The file is not stored in this browser.</EmptyState>
  if (a.mime === 'application/pdf')
    return blobUrl ? <iframe title={a.name} src={blobUrl} className="h-[70vh] w-full rounded-lg border border-line" /> : <LoaderCircle className="mx-auto animate-spin text-navy" />
  return <img src={url} alt={a.name} className="mx-auto max-h-[70vh] rounded-lg" />
}

export function AttachmentsTab({ permit }: { permit: WorkPermit }) {
  const [open, setOpen] = useState<Attachment | null>(null)

  const download = async (a: Attachment) => {
    const url = await getFile(a.fileId)
    if (!url) return toast.error('The file is not stored in this browser.')
    const link = document.createElement('a')
    link.href = url
    link.download = a.name
    link.click()
  }

  if (permit.attachments.length === 0) return <EmptyState title="No attachments">Documents are attached when the permit is created or edited.</EmptyState>
  return (
    <>
      <ul className="divide-y divide-line rounded-xl border border-line">
        {permit.attachments.map((a) => (
          <li key={a.id} className="flex flex-wrap items-center gap-4 px-4 py-3">
            {a.mime === 'application/pdf' ? <FileText className="text-[#C62828]" /> : <ImageIcon className="text-navy" />}
            <div className="min-w-0 flex-1">
              <div className="truncate text-[0.9375rem] text-ink">{a.name}</div>
              <div className="text-[0.8125rem] text-muted">
                {a.mime === 'application/pdf' ? 'PDF' : 'Image'} · {fmtBytes(a.size)}
              </div>
            </div>
            <button type="button" onClick={() => setOpen(a)} className="inline-flex items-center gap-1.5 text-[0.9375rem] text-navy hover:underline">
              <Eye size={16} /> Preview
            </button>
            <button type="button" onClick={() => download(a)} className="inline-flex items-center gap-1.5 text-[0.9375rem] text-navy hover:underline">
              <Download size={16} /> Download
            </button>
          </li>
        ))}
      </ul>
      {open && (
        <Modal open onClose={() => setOpen(null)} title={open.name} icon={<FileText size={20} />} size="xl">
          <Preview a={open} />
        </Modal>
      )}
    </>
  )
}
