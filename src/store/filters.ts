/** List filtering (pure). Applied filters are mirrored in the URL so links and Back keep them. */
import type { PermitFilter, WorkPermit } from '../types'
import { fromInputDate } from '../lib/time'

export const emptyFilter = (): PermitFilter => ({
  site: '',
  permitTypeId: '',
  typeOfWorkId: '',
  typeOfRequest: '',
  status: '',
  permitId: '',
  vendorId: '',
  dateWise: 'plannedStart',
  from: '',
  to: '',
  requesterId: '',
  assetId: '',
})

const KEYS = Object.keys(emptyFilter()) as (keyof PermitFilter)[]

/** Number of fields that actually narrow the list (Date Wise alone does not). */
export function activeFilterCount(f: PermitFilter): number {
  return KEYS.filter((k) => k !== 'dateWise' && String(f[k]).trim() !== '').length
}

/** Returns an error message when the date range is invalid. */
export function filterError(f: PermitFilter): string | null {
  if (f.from && f.to && f.from > f.to) return '"To" date must be on or after the "From" date'
  return null
}

const normRef = (s: string) => s.trim().toUpperCase().replace(/^#/, '')

export function applyFilter(permits: WorkPermit[], f: PermitFilter): WorkPermit[] {
  const from = f.from ? fromInputDate(f.from) : null
  const to = f.to ? fromInputDate(f.to, true) : null
  const ref = normRef(f.permitId)
  return permits.filter((p) => {
    if (f.site && p.siteCode !== f.site) return false
    if (f.permitTypeId && p.permitTypeId !== f.permitTypeId) return false
    if (f.typeOfWorkId && p.typeOfWorkId !== f.typeOfWorkId) return false
    if (f.typeOfRequest && p.typeOfRequest !== f.typeOfRequest) return false
    if (f.status && p.status !== f.status) return false
    if (ref) {
      // "12" matches WP-00012 exactly; "WP-0001" matches by prefix/substring
      const hit = /^\d+$/.test(ref) ? Number(p.reference.slice(3)) === Number(ref) : p.reference.includes(ref)
      if (!hit) return false
    }
    if (f.vendorId && p.vendorId !== f.vendorId) return false
    if (f.requesterId && p.requesterId !== f.requesterId) return false
    if (f.assetId && p.assetId !== f.assetId) return false
    const ts = f.dateWise === 'createdOn' ? p.createdAt : p.plannedStart
    if (from !== null && ts < from) return false
    if (to !== null && ts > to) return false
    return true
  })
}

export function filterToParams(f: PermitFilter): URLSearchParams {
  const sp = new URLSearchParams()
  for (const k of KEYS) {
    const v = String(f[k]).trim()
    if (v && !(k === 'dateWise' && v === 'plannedStart')) sp.set(k, v)
  }
  return sp
}

export function paramsToFilter(sp: URLSearchParams): PermitFilter {
  const f = emptyFilter()
  for (const k of KEYS) {
    const v = sp.get(k)
    if (v === null) continue
    if (k === 'dateWise') f.dateWise = v === 'createdOn' ? 'createdOn' : 'plannedStart'
    else f[k] = v
  }
  return f
}
