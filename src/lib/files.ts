import { createStore, get, set, del, clear, setMany } from 'idb-keyval'
import { uid } from './ids'

/**
 * Binary content (attachments, checklist photos, signatures) lives in IndexedDB as data URLs.
 * The main store (localStorage) keeps only the file ids, so large files never hit the
 * ~5 MB localStorage limit.
 */
const store = createStore('socampus-work-permit', 'files')

export const MAX_FILE_BYTES = 2 * 1024 * 1024
export const ACCEPTED_DOC_TYPES = ['image/png', 'image/jpeg', 'application/pdf']

export async function putFile(dataUrl: string, id = uid('f_')): Promise<string> {
  await set(id, dataUrl, store)
  return id
}
export const putFiles = (entries: [string, string][]) => setMany(entries, store)
export const getFile = (id: string) => get<string>(id, store)
export const deleteFile = (id: string) => del(id, store)
export const clearFiles = () => clear(store)

export function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result))
    r.onerror = () => reject(r.error ?? new Error('Could not read file'))
    r.readAsDataURL(file)
  })
}

/** Downscale a photo to max `maxPx` on the long edge, re-encoded as JPEG. */
export async function downscaleImage(file: Blob, maxPx = 1280, quality = 0.82): Promise<string> {
  const src = await readAsDataUrl(file)
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image()
    i.onload = () => resolve(i)
    i.onerror = () => reject(new Error('Not a readable image'))
    i.src = src
  })
  const scale = Math.min(1, maxPx / Math.max(img.width, img.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(img.width * scale)
  canvas.height = Math.round(img.height * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) return src
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', quality)
}

export const fmtBytes = (n: number) => (n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(0)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`)
