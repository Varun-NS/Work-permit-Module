/**
 * Helpdesk tickets (simulated). When facility checklist items (cleaning, safety precaution…) are
 * answered No, the person can press "Raise Helpdesk Ticket". Nothing is raised automatically.
 * One ticket covers the whole checklist and lists every facility item answered No.
 * Items that are the vendor's own responsibility (their tools, PPE, competence) are never included.
 */
import type { ActorSlot, ChecklistAnswer, ChecklistItem, ChecklistKind, HelpdeskCategory, HelpdeskIssue, HelpdeskTicket, ProfileId, WorkPermit } from '../types'
import { actorFor, makeLog, nextSlot } from './lifecycle'
import { TERMINAL_STATUSES } from '../lib/status'
import { uid } from '../lib/ids'

/** Log action for a raised ticket (also counted in Insights › Exceptions). */
export const TICKET_LOG_ACTION = 'Helpdesk ticket raised'
/** Log action when more items are added to the checklist's ticket. */
export const TICKET_UPDATE_LOG_ACTION = 'Helpdesk ticket updated'

/** First ticket number on a fresh site (HD-10421). */
const FIRST_TICKET = 10421

/** Sample-data defaults: questions that are facility issues. Also used to upgrade older saved checklists. */
export const DEFAULT_HELPDESK_QUESTIONS = new Set([
  'Fire extinguisher placed at site',
  'Combustible material removed from the area',
  'Smoke detectors in the area isolated by BMS team',
  'Fire watch person assigned',
  'Electrical supply isolated and LOTO implemented',
  'Caution board displayed at the site of work',
  'Equipment earthed',
  'Area below barricaded',
  'Atmosphere tested and safe to enter',
  'Ventilation provided',
  'Rescue equipment available',
  'Area barricaded',
  'Caution board displayed',
  'Lockout and tagout removed and supply restored',
  'Area cleaned',
])

export function ticketCategory(question: string): HelpdeskCategory {
  if (/clean|combustible|housekeep|waste|debris/i.test(question)) return 'Housekeeping'
  if (/fire|extinguisher|smoke|barricad|caution|isolat|loto|lockout|earth|atmosphere|ventilat|rescue|watch/i.test(question)) return 'Safety precaution'
  return 'Facility'
}

/** Next HD number: one above the highest ever used (tickets and status log entries of all permits). */
export function nextTicketNumber(permits: WorkPermit[]): string {
  let max = FIRST_TICKET - 1
  const see = (text?: string) => {
    const n = Number(text?.match(/^HD-(\d+)/)?.[1])
    if (n > max) max = n
  }
  for (const p of permits) {
    p.helpdeskTickets?.forEach((t) => see(t.number))
    p.statusLog.forEach((l) => l.action === TICKET_LOG_ACTION && see(l.comment))
  }
  return `HD-${max + 1}`
}

/** The ticket of a checklist, if one was raised (at most one per checklist). */
export function ticketFor(p: WorkPermit, checklist: ChecklistKind): HelpdeskTicket | undefined {
  return p.helpdeskTickets?.find((t) => t.checklist === checklist)
}

/** The checklist's ticket keyed by each item it covers. */
export function ticketsByItem(p: WorkPermit, checklist: ChecklistKind): Record<string, HelpdeskTicket> {
  const t = ticketFor(p, checklist)
  return t ? Object.fromEntries(t.issues.map((i) => [i.itemId, t])) : {}
}

/** Facility items currently answered No. */
export function facilityIssues(items: ChecklistItem[], answers: Record<string, ChecklistAnswer>): HelpdeskIssue[] {
  return [...items]
    .sort((a, b) => a.order - b.order)
    .filter((i) => i.helpdesk && i.answerType === 'yesno' && answers[i.id]?.value === 'No')
    .map((i) => ({ itemId: i.id, question: i.question, category: ticketCategory(i.question), comment: answers[i.id]?.comment?.trim() || undefined }))
}

/** Categories on a ticket, e.g. "Housekeeping, Safety precaution". */
export const ticketCategories = (t: HelpdeskTicket) => [...new Set(t.issues.map((i) => i.category))].join(', ')

/** The role in which a person may raise tickets on this permit (requester or one of its actors), or null. */
export function ticketSlot(p: WorkPermit, id: ProfileId): ActorSlot | null {
  if (TERMINAL_STATUSES.includes(p.status)) return null
  const next = nextSlot(p)?.slot
  if (next && actorFor(p, next) === id) return next
  return (['requester', 'approver', 'issuer', 'validator', 'reviewer'] as const).find((s) => actorFor(p, s) === id) ?? null
}

/**
 * Raise the checklist's ticket, or add new items to it when it already exists.
 * Adds a status log entry (status unchanged). Returns null when there is nothing new to report.
 */
export function raiseTicket(
  p: WorkPermit,
  checklist: ChecklistKind,
  issues: HelpdeskIssue[],
  o: { number: string; at: number; byName: string; byRole: string; location: string },
): { permit: WorkPermit; ticket: HelpdeskTicket; added: number; updated: boolean } | null {
  const open = ticketFor(p, checklist)
  const fresh = issues.filter((i) => !open?.issues.some((x) => x.itemId === i.itemId))
  if (!fresh.length) return null
  const ticket: HelpdeskTicket = open
    ? { ...open, issues: [...open.issues, ...fresh] }
    : { id: uid('hd_'), number: o.number, checklist, issues: fresh, location: o.location, raisedAt: o.at, raisedBy: o.byName, status: 'Open' }
  const which = checklist === 'readiness' ? 'readiness checklist' : 'work checklist'
  const list = fresh.map((i) => `"${i.question}"`).join(', ')
  const log = makeLog(
    open ? TICKET_UPDATE_LOG_ACTION : TICKET_LOG_ACTION,
    p.status,
    p.status,
    o.byName,
    o.byRole,
    o.at,
    `${ticket.number}: ${open ? 'added ' : ''}${fresh.length} item${fresh.length === 1 ? '' : 's'} answered No on the ${which}: ${list}. Location: ${ticket.location}.`,
  )
  const tickets = open ? p.helpdeskTickets!.map((t) => (t.id === open.id ? ticket : t)) : [...(p.helpdeskTickets ?? []), ticket]
  return { permit: { ...p, helpdeskTickets: tickets, statusLog: [...p.statusLog, log] }, ticket, added: fresh.length, updated: !!open }
}

/** Saved data before version 12 had one ticket per question: merge them into one ticket per checklist. */
export function mergeLegacyTickets(list: unknown[] | undefined): HelpdeskTicket[] | undefined {
  if (!list) return undefined
  const out: HelpdeskTicket[] = []
  for (const raw of list as (HelpdeskTicket & Partial<HelpdeskIssue>)[]) {
    const { itemId, question, category, ...rest } = raw
    const issues: HelpdeskIssue[] = raw.issues ?? [{ itemId: itemId!, question: question!, category: category! }]
    const same = out.find((t) => t.checklist === raw.checklist)
    if (same) same.issues.push(...issues)
    else out.push({ ...rest, issues: [...issues] })
  }
  return out
}
