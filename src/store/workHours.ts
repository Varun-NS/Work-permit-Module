/**
 * Site work hours (proposed): the daily window in which work may be done at the site.
 * Pure functions used by the Create/Edit form, Extend, Start Work and the after-hours alert.
 * All times are IST wall-clock; a permit must start and end on the same day inside the window.
 */
import { TZDate } from '@date-fns/tz'
import type { Employee, PermitStatus, ProfileId, Settings, WorkHours, WorkPermit } from '../types'
import { TZ, dayKey, fmtDate, istAt } from '../lib/time'
import { PROFILE_BY_ID } from '../data/profiles'

/** "07:30" -> 450 */
export const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

/** Minutes since IST midnight. */
export const minuteOfDay = (ts: number) => {
  const d = new TZDate(ts, TZ)
  return d.getHours() * 60 + d.getMinutes()
}

/** The rule is in force (switched on in Setup). */
export const workHoursOn = (s: Settings): boolean => !!(s.features.workHours && s.workHours)

export const workHoursLabel = (w: WorkHours) => `${w.start} to ${w.end}`

/** Problems with a planned window under the site work hours; empty when fine or when the rule is off. */
export function checkWorkWindow(start: number | null, end: number | null, s: Settings): { start?: string; end?: string } {
  if (!workHoursOn(s)) return {}
  const w = s.workHours
  const open = toMinutes(w.start)
  const close = toMinutes(w.end)
  const e: { start?: string; end?: string } = {}
  if (start) {
    const sm = minuteOfDay(start)
    if (sm < open || sm >= close) e.start = `Outside site work hours (${workHoursLabel(w)}). Start at ${w.start} or later, before ${w.end}.`
  }
  if (start && end && end > start) {
    if (dayKey(end) !== dayKey(start)) e.end = `Work must end on the same day it starts (${fmtDate(start)}), by ${w.end}.`
    else if (minuteOfDay(end) > close) e.end = `Outside site work hours (${workHoursLabel(w)}). Work must end by ${w.end}.`
  }
  return e
}

/** Start Work is only allowed while the site is inside its work hours. */
export function startWorkBlock(now: number, s: Settings): string | null {
  if (!workHoursOn(s)) return null
  const m = minuteOfDay(now)
  const w = s.workHours
  return m < toMinutes(w.start) || m >= toMinutes(w.end) ? `Work can start only during site work hours (${workHoursLabel(w)}).` : null
}

const FINAL: PermitStatus[] = ['Closed', 'Rejected', 'Cancelled', 'Expired']

/** End of the work-hours window on the day the permit is planned to end. */
export function windowEndFor(p: WorkPermit, s: Settings): number {
  const close = toMinutes(s.workHours.end)
  return istAt(p.plannedEnd, 0, Math.floor(close / 60), close % 60)
}

/** Permit is not closed although the site work hours for its day are over. */
export function isOpenAfterHours(p: WorkPermit, now: number, s: Settings): boolean {
  return workHoursOn(s) && !FINAL.includes(p.status) && now >= windowEndFor(p, s)
}

export interface AlertRecipient {
  name: string
  role: string
  /** set when the person is one of the demo profiles (gets an in-app notification too) */
  profileId?: ProfileId
}

/** People alerted for a permit still open after hours: the configured list plus (optionally) the requester and issuer. */
export function afterHoursRecipients(p: WorkPermit, s: Settings, employees: Employee[]): AlertRecipient[] {
  const list: AlertRecipient[] = []
  const add = (r: AlertRecipient) => {
    if (!list.some((x) => x.name === r.name)) list.push(r)
  }
  for (const id of s.workHours.notifyEmployeeIds) {
    const e = employees.find((x) => x.id === id)
    if (e && e.active) add({ name: e.name, role: e.designation, profileId: e.profileId })
  }
  if (s.workHours.notifyPermitPeople) {
    for (const [id, role] of [
      [p.requesterId, 'Requester'],
      [p.actors.issuer, 'Issuer'],
    ] as const)
      add({ name: PROFILE_BY_ID[id].name, role, profileId: id })
  }
  return list
}

export function validateWorkHours(w: WorkHours, employees: Employee[]): { start?: string; end?: string; people?: string } {
  const e: { start?: string; end?: string; people?: string } = {}
  if (!/^\d{2}:\d{2}$/.test(w.start)) e.start = 'This field is required'
  if (!/^\d{2}:\d{2}$/.test(w.end)) e.end = 'This field is required'
  if (!e.start && !e.end) {
    if (toMinutes(w.end) <= toMinutes(w.start)) e.end = 'End time must be after the start time (work ends on the same day)'
    else if (toMinutes(w.end) - toMinutes(w.start) < 60) e.end = 'Allow at least 1 hour of work time'
  }
  const active = w.notifyEmployeeIds.filter((id) => employees.some((x) => x.id === id && x.active))
  if (active.length === 0) e.people = 'Add at least one active person to alert'
  return e
}
