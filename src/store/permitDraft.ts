/**
 * Creating / editing a permit: draft shape, validation and building the permit record.
 * Pure functions, shared by the Create form and the sample-data generator.
 */
import type {
  Employee,
  ApprovalMapping,
  Asset,
  Attachment,
  ChecklistSnapshot,
  ChecklistTemplate,
  LocationNode,
  PermitType,
  ProfileId,
  Settings,
  Site,
  TypeOfRequest,
  TypeOfWork,
  Vendor,
  WorkPermit,
} from '../types'
import { HOUR, MIN, fmtDateTime } from '../lib/time'
import { uid } from '../lib/ids'
import { makeLog, roleLabel } from './lifecycle'
import { checkWorkWindow } from './workHours'
import { PROFILE_BY_ID } from '../data/profiles'

export interface Masters {
  site: Site
  locations: LocationNode[]
  assets: Asset[]
  vendors: Vendor[]
  typesOfWork: TypeOfWork[]
  permitTypes: PermitType[]
  checklists: ChecklistTemplate[]
  mappings: ApprovalMapping[]
  employees: Employee[]
}

export interface PermitDraft {
  title: string
  description: string
  requestee: 'Self' | 'Other'
  requesteeName: string
  requesteeEmail: string
  requesteeMobile: string
  assetType: 'Equipment' | 'Space'
  assetId: string
  locationId: string
  typeOfRequest: TypeOfRequest | ''
  typeOfWorkId: string
  permitTypeId: string
  plannedStart: number | null
  plannedEnd: number | null
  poReference: string
  hazards: string
  vendorId: string
  vendorContact: string
  vendorMobile: string
  workers: string
  attachments: Attachment[]
}

export const emptyDraft = (): PermitDraft => ({
  title: '',
  description: '',
  requestee: 'Self',
  requesteeName: '',
  requesteeEmail: '',
  requesteeMobile: '',
  assetType: 'Equipment',
  assetId: '',
  locationId: '',
  typeOfRequest: '',
  typeOfWorkId: '',
  permitTypeId: '',
  plannedStart: null,
  plannedEnd: null,
  poReference: '',
  hazards: '',
  vendorId: '',
  vendorContact: '',
  vendorMobile: '',
  workers: '',
  attachments: [],
})

export const draftFromPermit = (p: WorkPermit): PermitDraft => ({
  title: p.title,
  description: p.description,
  requestee: p.requestee,
  requesteeName: p.requesteeName ?? '',
  requesteeEmail: p.requesteeEmail ?? '',
  requesteeMobile: p.requesteeMobile ?? '',
  assetType: p.assetType,
  assetId: p.assetId ?? '',
  locationId: p.locationId,
  typeOfRequest: p.typeOfRequest,
  typeOfWorkId: p.typeOfWorkId,
  permitTypeId: p.permitTypeId,
  plannedStart: p.plannedStart,
  plannedEnd: p.plannedEnd,
  poReference: p.poReference ?? '',
  hazards: p.hazards ?? '',
  vendorId: p.vendorId,
  vendorContact: p.vendorContact,
  vendorMobile: p.vendorMobile,
  workers: p.workers ? String(p.workers) : '',
  attachments: p.attachments,
})

/** Indian 10-digit mobile number */
export const MOBILE_RE = /^[6-9]\d{9}$/
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export type DraftErrors = Partial<Record<keyof PermitDraft, string>>

export function validateDraft(d: PermitDraft, m: Masters, settings: Settings, now: number, editing = false): DraftErrors {
  const e: DraftErrors = {}
  const req = 'This field is required'
  if (!d.title.trim()) e.title = req
  else if (d.title.trim().length < 5) e.title = 'Use at least 5 characters'
  if (!d.description.trim()) e.description = req
  if (d.requestee === 'Other') {
    if (!d.requesteeName.trim()) e.requesteeName = req
    if (!d.requesteeMobile.trim()) e.requesteeMobile = req
    else if (!MOBILE_RE.test(d.requesteeMobile.trim())) e.requesteeMobile = 'Enter a valid 10-digit mobile number'
    if (d.requesteeEmail.trim() && !EMAIL_RE.test(d.requesteeEmail.trim())) e.requesteeEmail = 'Enter a valid email address'
  }
  // Equipment brings its own location, so a problem with it is shown on the Equipment field (the only one visible)
  const equipment = d.assetType === 'Equipment'
  if (equipment && !d.assetId) e.assetId = req
  else if (!d.locationId) e[equipment ? 'assetId' : 'locationId'] = equipment ? 'This equipment has no location (see Setup)' : req
  if (!d.typeOfRequest) e.typeOfRequest = req
  if (!d.typeOfWorkId) e.typeOfWorkId = req
  if (!d.permitTypeId) e.permitTypeId = req
  if (!d.plannedStart) e.plannedStart = req
  if (!d.plannedEnd) e.plannedEnd = req
  if (!d.vendorId) e.vendorId = req
  if (!d.vendorContact.trim()) e.vendorContact = req
  if (!d.vendorMobile.trim()) e.vendorMobile = req
  else if (!MOBILE_RE.test(d.vendorMobile.trim())) e.vendorMobile = 'Enter a valid 10-digit mobile number'
  if (d.workers && (!/^\d+$/.test(d.workers) || Number(d.workers) < 1 || Number(d.workers) > 200)) e.workers = 'Enter a number between 1 and 200'

  if (d.plannedStart && d.plannedEnd) {
    if (d.plannedEnd <= d.plannedStart) e.plannedEnd = 'Planned end must be after planned start'
    const pt = m.permitTypes.find((t) => t.id === d.permitTypeId)
    if (pt && d.plannedEnd - d.plannedStart > pt.maxDurationHours * HOUR)
      e.plannedEnd = `${pt.name} permits can be at most ${pt.maxDurationHours} hours long`
  }
  if (!editing && d.plannedStart && d.plannedStart < now - 15 * MIN) e.plannedStart = 'Planned start cannot be in the past'
  if (d.plannedEnd && d.plannedEnd <= now) e.plannedEnd = e.plannedEnd ?? `Planned end must be after now (${fmtDateTime(now)})`

  const pt = m.permitTypes.find((t) => t.id === d.permitTypeId)
  if (pt && !m.mappings.find((x) => x.permitTypeId === pt.id && x.active)) e.permitTypeId = 'No active approval mapping for this permit type (see Setup)'
  if (!editing) {
    // Setup may deactivate a master while the form is open
    if (pt && !pt.active) e.permitTypeId = `${pt.name} has been deactivated in Setup`
    const v = m.vendors.find((x) => x.id === d.vendorId)
    if (v && !v.active) e.vendorId = `${v.name} is inactive`
    const tow = m.typesOfWork.find((x) => x.id === d.typeOfWorkId)
    if (tow && !tow.active) e.typeOfWorkId = `${tow.name} has been deactivated in Setup`
    const asset = d.assetType === 'Equipment' ? m.assets.find((x) => x.id === d.assetId) : undefined
    if (asset && asset.active === false) e.assetId = `${asset.name} has been deactivated in Setup`
    const loc = m.locations.find((x) => x.id === d.locationId)
    if (loc && loc.active === false) e[equipment ? 'assetId' : 'locationId'] ??= `${loc.location} has been deactivated in Setup`
  }
  // Site work hours (Setup > Time Rules): start and end inside the daily window, same day
  const wh = checkWorkWindow(d.plannedStart, d.plannedEnd, settings)
  if (wh.start && !e.plannedStart) e.plannedStart = wh.start
  if (wh.end && !e.plannedEnd) e.plannedEnd = wh.end
  return e
}

export function snapshotChecklist(m: Masters, id: string): ChecklistSnapshot {
  const t = m.checklists.find((c) => c.id === id)
  if (!t) return { templateId: id, name: '-', items: [] }
  return { templateId: t.id, name: t.name, items: t.items.map((i) => ({ ...i })) }
}

/** Build a new Requested permit (the "Create" transition). Assumes validateDraft passed. */
export function buildPermit(d: PermitDraft, m: Masters, requesterId: ProfileId, reference: string, now: number): WorkPermit {
  const pt = m.permitTypes.find((t) => t.id === d.permitTypeId)!
  const map = (m.mappings.find((x) => x.permitTypeId === pt.id && x.active) ?? m.mappings.find((x) => x.permitTypeId === pt.id))!
  const prof = PROFILE_BY_ID[requesterId]
  return {
    id: uid('wp_'),
    reference,
    title: d.title.trim(),
    description: d.description.trim(),
    siteCode: m.site.code,
    requesterId,
    requestee: d.requestee,
    requesteeName: d.requestee === 'Other' ? d.requesteeName.trim() : undefined,
    requesteeEmail: d.requestee === 'Other' ? d.requesteeEmail.trim() || undefined : undefined,
    requesteeMobile: d.requestee === 'Other' ? d.requesteeMobile.trim() : undefined,
    assetType: d.assetType,
    assetId: d.assetType === 'Equipment' ? d.assetId : undefined,
    locationId: d.locationId,
    typeOfRequest: d.typeOfRequest as TypeOfRequest,
    typeOfWorkId: d.typeOfWorkId,
    permitTypeId: pt.id,
    plannedStart: d.plannedStart!,
    plannedEnd: d.plannedEnd!,
    poReference: d.poReference.trim() || undefined,
    hazards: d.hazards.trim() || undefined,
    vendorId: d.vendorId,
    vendorContact: d.vendorContact.trim(),
    vendorMobile: d.vendorMobile.trim(),
    workers: d.workers ? Number(d.workers) : undefined,
    attachments: d.attachments,
    readinessChecklist: snapshotChecklist(m, pt.readinessChecklistId),
    workChecklist: snapshotChecklist(m, pt.workChecklistId),
    fireWatchRequired: pt.fireWatchRequired,
    maxDurationHours: pt.maxDurationHours,
    spareParts: [],
    extensions: [],
    actors: { approver: map.approver, issuer: map.issuer, validator: map.validator, reviewer: map.reviewer },
    status: 'Requested',
    createdAt: now,
    statusLog: [makeLog('Created', null, 'Requested', prof.name, roleLabel(requesterId, 'requester'), now)],
  }
}

/** Fields an edit may change (everything from the draft; snapshots are refreshed only if the permit type changed). */
export function editChanges(p: WorkPermit, d: PermitDraft, m: Masters): Partial<WorkPermit> {
  const rebuilt = buildPermit(d, m, p.requesterId, p.reference, p.createdAt)
  const typeChanged = d.permitTypeId !== p.permitTypeId
  const { id: _id, statusLog: _l, status: _s, createdAt: _c, reference: _r, ...fields } = rebuilt
  void _id, _l, _s, _c, _r
  if (!typeChanged) {
    fields.readinessChecklist = p.readinessChecklist
    fields.workChecklist = p.workChecklist
    fields.actors = p.actors
    fields.fireWatchRequired = p.fireWatchRequired
    fields.maxDurationHours = p.maxDurationHours
  }
  return fields
}
