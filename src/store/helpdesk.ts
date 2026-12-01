/**
 * Helpdesk tickets (simulated). When a facility checklist item (cleaning, safety precaution…) is
 * answered No, a ticket is raised in the Helpdesk module so the facility team can fix it.
 * Items that are the vendor's own responsibility (their tools, PPE, competence) do not raise tickets.
 */
import type { ChecklistItem, ChecklistKind, HelpdeskTicket, WorkPermit } from '../types'
import { makeLog } from './lifecycle'
import { uid } from '../lib/ids'

/** Log action for a raised ticket (also counted in Insights › Exceptions). */
export const TICKET_LOG_ACTION = 'Helpdesk ticket raised'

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

export function ticketCategory(question: string): HelpdeskTicket['category'] {
  if (/clean|combustible|housekeep|waste|debris/i.test(question)) return 'Housekeeping'
  if (/fire|extinguisher|smoke|barricad|caution|isolat|loto|lockout|earth|atmosphere|ventilat|rescue|watch/i.test(question)) return 'Safety precaution'
  return 'Facility'
}

/** Next HD number across all permits (tickets are never deleted, so the count only grows). */
export function nextTicketNumber(permits: WorkPermit[]): string {
  const n = permits.reduce((s, p) => s + (p.helpdeskTickets?.length ?? 0), 0)
  return `HD-${FIRST_TICKET + n}`
}

/** The open ticket already raised for this checklist item, if any (one per item, no duplicates). */
export function ticketFor(p: WorkPermit, checklist: ChecklistKind, itemId: string): HelpdeskTicket | undefined {
  return p.helpdeskTickets?.find((t) => t.checklist === checklist && t.itemId === itemId && t.status === 'Open')
}

/** Tickets of one checklist, keyed by item id. */
export function ticketsByItem(p: WorkPermit, checklist: ChecklistKind): Record<string, HelpdeskTicket> {
  return Object.fromEntries((p.helpdeskTickets ?? []).filter((t) => t.checklist === checklist).map((t) => [t.itemId, t]))
}

/**
 * Raise a ticket for a facility item answered No. Returns the existing open ticket instead of a
 * duplicate. Adds a status log entry (status unchanged).
 */
export function raiseTicket(
  p: WorkPermit,
  checklist: ChecklistKind,
  item: ChecklistItem,
  o: { number: string; at: number; byName: string; byRole: string; location: string },
): { permit: WorkPermit; ticket: HelpdeskTicket; existing: boolean } {
  const open = ticketFor(p, checklist, item.id)
  if (open) return { permit: p, ticket: open, existing: true }
  const ticket: HelpdeskTicket = {
    id: uid('hd_'),
    number: o.number,
    checklist,
    itemId: item.id,
    question: item.question,
    category: ticketCategory(item.question),
    location: o.location,
    raisedAt: o.at,
    raisedBy: o.byName,
    status: 'Open',
  }
  const which = checklist === 'readiness' ? 'readiness checklist' : 'work checklist'
  const log = makeLog(TICKET_LOG_ACTION, p.status, p.status, o.byName, o.byRole, o.at, `${ticket.number} (${ticket.category}): "${item.question}" answered No on the ${which}. Location: ${o.location}.`)
  return { permit: { ...p, helpdeskTickets: [...(p.helpdeskTickets ?? []), ticket], statusLog: [...p.statusLog, log] }, ticket, existing: false }
}
