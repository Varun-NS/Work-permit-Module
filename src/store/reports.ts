/** Report builders (pure): CSV rows for the list downloads. */
import type { WorkPermit } from '../types'
import type { Lookups } from './lookups'
import { PROFILE_BY_ID } from '../data/profiles'
import { TERMINAL_STATUSES } from '../lib/status'
import { dayKey, fmtDateTime } from '../lib/time'
import { toCsv } from '../lib/csv'

const HEADER = [
  'Reference',
  'Status',
  'Permit Type',
  'Type of Request',
  'Type of Work',
  'Title',
  'Description',
  'Vendor',
  'Vendor Contact',
  'Vendor Mobile',
  'No. of Workers',
  'Asset',
  'Building',
  'Floor',
  'Location',
  'Planned Start',
  'Planned End',
  'Actual Start',
  'Actual End',
  'Extensions',
  'PO Reference',
  'Site',
  'Requestor',
  'Requestee',
  'Created On',
  'Approver',
  'Issuer',
  'Validator',
  'Reviewer',
]

export function permitsCsv(rows: WorkPermit[], L: Lookups): string {
  const name = (id: keyof typeof PROFILE_BY_ID) => PROFILE_BY_ID[id]?.name ?? ''
  return toCsv(
    HEADER,
    rows.map((p) => {
      const loc = L.location(p.locationId)
      return [
        p.reference,
        p.status,
        L.permitType(p.permitTypeId)?.name,
        p.typeOfRequest,
        L.typeOfWork(p.typeOfWorkId)?.name,
        p.title,
        p.description,
        L.vendor(p.vendorId)?.name,
        p.vendorContact,
        p.vendorMobile,
        p.workers,
        p.assetType === 'Equipment' ? L.asset(p.assetId)?.name : 'NA (Space)',
        loc?.building,
        loc?.floor,
        loc?.location,
        fmtDateTime(p.plannedStart),
        fmtDateTime(p.plannedEnd),
        p.actualStart ? fmtDateTime(p.actualStart) : '',
        p.actualEnd ? fmtDateTime(p.actualEnd) : '',
        p.extensions.length,
        p.poReference,
        L.siteLabel,
        name(p.requesterId),
        p.requestee === 'Other' ? [p.requesteeName, p.requesteeMobile, p.requesteeEmail].filter(Boolean).join(' / ') : 'Self',
        fmtDateTime(p.createdAt),
        name(p.actors.approver),
        name(p.actors.issuer),
        name(p.actors.validator),
        name(p.actors.reviewer),
      ]
    }),
  )
}

/** Open permits (not closed/rejected/cancelled/expired, not already in review) whose planned end is today (IST). */
export function expiringToday(permits: WorkPermit[], now: number): WorkPermit[] {
  const today = dayKey(now)
  return permits
    .filter((p) => !TERMINAL_STATUSES.includes(p.status) && p.status !== 'Pending Review' && dayKey(p.plannedEnd) === today)
    .sort((a, b) => a.plannedEnd - b.plannedEnd)
}
