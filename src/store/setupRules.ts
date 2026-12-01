/** Setup (master data) validation rules — pure functions used by the Setup screens. */
import type { ApprovalMapping, Asset, ChecklistItem, ChecklistKind, Employee, LocationNode, PermitType, Settings, Vendor } from '../types'
import { EMAIL_RE, MOBILE_RE, type Masters } from './permitDraft'

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

export type PermitTypeDraft = Omit<PermitType, 'id'>

export function validatePermitType(d: PermitTypeDraft, m: Masters, editingId?: string): Partial<Record<keyof PermitTypeDraft, string>> {
  const e: Partial<Record<keyof PermitTypeDraft, string>> = {}
  if (!d.name.trim()) e.name = 'This field is required'
  else if (m.permitTypes.some((t) => t.id !== editingId && sameName(t.name, d.name))) e.name = 'A permit type with this name already exists'
  if (!Number.isInteger(d.maxDurationHours) || d.maxDurationHours < 1 || d.maxDurationHours > 24) e.maxDurationHours = 'Enter whole hours between 1 and 24'
  const rc = m.checklists.find((c) => c.id === d.readinessChecklistId)
  if (!rc) e.readinessChecklistId = 'This field is required'
  else if (!rc.active && d.active) e.readinessChecklistId = 'This checklist is inactive'
  const wc = m.checklists.find((c) => c.id === d.workChecklistId)
  if (!wc) e.workChecklistId = 'This field is required'
  else if (!wc.active && d.active) e.workChecklistId = 'This checklist is inactive'
  return e
}

export interface ChecklistDraft {
  name: string
  kind: ChecklistKind
  active: boolean
  items: ChecklistItem[]
}

export interface ChecklistErrors {
  name?: string
  general?: string
  items: Record<string, string>
  /** Non-blocking advice */
  warning?: string
}

export function validateChecklist(d: ChecklistDraft, m: Masters, editingId?: string): ChecklistErrors {
  const e: ChecklistErrors = { items: {} }
  if (!d.name.trim()) e.name = 'This field is required'
  else if (m.checklists.some((c) => c.id !== editingId && sameName(c.name, d.name))) e.name = 'A checklist with this name already exists'
  if (d.items.length === 0) e.general = 'Add at least one item'
  const seen = new Set<string>()
  for (const it of d.items) {
    const q = it.question.trim().toLowerCase()
    if (!q) e.items[it.id] = 'Enter the question'
    else if (seen.has(q)) e.items[it.id] = 'Duplicate question'
    seen.add(q)
  }
  if (d.kind === 'readiness' && d.items.length > 0 && !d.items.some((i) => i.critical && i.answerType === 'yesno'))
    e.warning = 'No critical Yes/No item: nothing on this checklist can block an unsafe permit.'
  return e
}

export const hasChecklistErrors = (e: ChecklistErrors) => !!(e.name || e.general || Object.keys(e.items).length)

/** Active permit types that use a checklist (blocks deactivation). */
export function checklistUsedBy(id: string, m: Masters): PermitType[] {
  return m.permitTypes.filter((t) => t.readinessChecklistId === id || t.workChecklistId === id)
}

export function canDeactivateChecklist(id: string, m: Masters): string | null {
  const used = checklistUsedBy(id, m).filter((t) => t.active)
  return used.length ? `Used by active permit type${used.length > 1 ? 's' : ''}: ${used.map((t) => t.name).join(', ')}. Change or deactivate them first.` : null
}

export function validateTypeOfWork(name: string, m: Masters, editingId?: string): string | null {
  if (!name.trim()) return 'This field is required'
  if (m.typesOfWork.some((t) => t.id !== editingId && sameName(t.name, name))) return 'This type of work already exists'
  return null
}

/** Soft warnings (do not block saving). */
export function mappingWarnings(x: ApprovalMapping): string[] {
  const w: string[] = []
  if (x.issuer === x.validator) w.push('Issuer and validator are the same person; an independent site check is recommended.')
  if (x.approver === x.issuer) w.push('Approver and issuer are the same person.')
  return w
}

export const TIME_LIMITS = {
  validationWindowMinutes: { min: 0, max: 240, label: 'Validation window (minutes before planned start)' },
  expiryReminderMinutes: { min: 5, max: 240, label: 'Expiry reminder (minutes before planned end)' },
  maxExtensions: { min: 1, max: 5, label: 'Maximum extensions per permit' },
} as const

export type TimeKey = keyof typeof TIME_LIMITS

export function validateTimeSetting(key: TimeKey, value: number): string | null {
  const l = TIME_LIMITS[key]
  if (!Number.isInteger(value) || value < l.min || value > l.max) return `Enter a whole number between ${l.min} and ${l.max}`
  return null
}

export type SettingsPatch = Partial<Settings>

// ---------------------------------------------------------------------------
// Employees, locations, equipment, vendors
// ---------------------------------------------------------------------------

export type Errors<T> = Partial<Record<keyof T, string>>
const REQ = 'This field is required'

export type EmployeeDraft = Omit<Employee, 'id' | 'profileId'>

export function validateEmployee(d: EmployeeDraft, m: Masters, editingId?: string): Errors<EmployeeDraft> {
  const e: Errors<EmployeeDraft> = {}
  if (!d.name.trim()) e.name = REQ
  if (!d.employeeId.trim()) e.employeeId = REQ
  else if (!/^[A-Za-z0-9-]{3,20}$/.test(d.employeeId.trim())) e.employeeId = 'Use 3–20 letters, numbers or dashes'
  else if (m.employees.some((x) => x.id !== editingId && sameName(x.employeeId, d.employeeId))) e.employeeId = 'Another employee already has this ID'
  if (!d.designation.trim()) e.designation = REQ
  if (!d.email.trim()) e.email = REQ
  else if (!EMAIL_RE.test(d.email.trim())) e.email = 'Enter a valid email address'
  else if (m.employees.some((x) => x.id !== editingId && sameName(x.email, d.email))) e.email = 'Another employee already uses this email'
  if (!d.mobile.trim()) e.mobile = REQ
  else if (!MOBILE_RE.test(d.mobile.trim())) e.mobile = 'Enter a valid 10-digit mobile number'
  return e
}

/** At least one active admin must remain, otherwise nobody could open Setup again. */
export function adminLockoutError(employees: Employee[]): string | null {
  return employees.some((x) => x.active && x.access === 'admin' && x.profileId)
    ? null
    : 'At least one demo profile must keep Admin access, otherwise nobody could open Setup again.'
}

export type LocationDraft = Omit<LocationNode, 'id'>

export function validateLocation(d: LocationDraft, m: Masters, editingId?: string): Errors<LocationDraft> {
  const e: Errors<LocationDraft> = {}
  if (!d.building.trim()) e.building = REQ
  if (!d.floor.trim()) e.floor = REQ
  if (!d.location.trim()) e.location = REQ
  else if (m.locations.some((x) => x.id !== editingId && sameName(x.location, d.location))) e.location = 'This location code already exists'
  return e
}

/** Active equipment installed at a location (blocks deactivating it). */
export const equipmentAt = (locationId: string, m: Masters): Asset[] => m.assets.filter((a) => a.locationId === locationId && a.active !== false)

export type AssetDraft = Omit<Asset, 'id'>

export function validateAsset(d: AssetDraft, m: Masters, editingId?: string): Errors<AssetDraft> {
  const e: Errors<AssetDraft> = {}
  if (!d.name.trim()) e.name = REQ
  else if (m.assets.some((x) => x.id !== editingId && sameName(x.name, d.name))) e.name = 'Equipment with this name already exists'
  if (!d.category.trim()) e.category = REQ
  if (!d.locationId) e.locationId = 'Choose the building, floor and location'
  return e
}

export type VendorDraft = Omit<Vendor, 'id'>

export function validateVendor(d: VendorDraft, m: Masters, editingId?: string): Errors<VendorDraft> {
  const e: Errors<VendorDraft> = {}
  if (!d.name.trim()) e.name = REQ
  else if (m.vendors.some((x) => x.id !== editingId && sameName(x.name, d.name))) e.name = 'A vendor with this name already exists'
  if (!d.contactPerson.trim()) e.contactPerson = REQ
  if (!d.mobile.trim()) e.mobile = REQ
  else if (!MOBILE_RE.test(d.mobile.trim())) e.mobile = 'Enter a valid 10-digit mobile number'
  return e
}
