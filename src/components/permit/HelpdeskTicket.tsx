import { create } from 'zustand'
import { Ticket } from 'lucide-react'
import type { ChecklistAnswer, ChecklistKind, HelpdeskTicket, WorkPermit } from '../../types'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'
import { useStore } from '../../store/useStore'
import { facilityIssues, ticketCategories, ticketFor, ticketSlot } from '../../store/helpdesk'
import { fmtDateTime } from '../../lib/time'

interface TicketDialogState {
  ticket: HelpdeskTicket | null
  /** Items added to an existing ticket (0 = the ticket is new) */
  added: number
  show: (ticket: HelpdeskTicket, added: number) => void
  close: () => void
}

const useTicketDialog = create<TicketDialogState>((set) => ({
  ticket: null,
  added: 0,
  show: (ticket, added) => set({ ticket, added }),
  close: () => set({ ticket: null }),
}))

/** Pop-up: "Ticket HD-… has been generated in Helpdesk". Mounted once in the app shell, above other pop-ups. */
export function HelpdeskTicketHost() {
  const { ticket, added, close } = useTicketDialog()
  if (!ticket) return null
  return (
    <Modal
      open
      onClose={close}
      title="Helpdesk"
      icon={<Ticket size={22} />}
      size="sm"
      hideCancel
      footer={
        <div className="flex w-full justify-center">
          <Button onClick={close} className="min-w-[6.875rem]">
            OK
          </Button>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-2 pt-2 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#E3F2FD] text-[#1565C0]">
          <Ticket size={28} />
        </span>
        <div className="text-[1.125rem] font-semibold text-[#1565C0]" role="status">
          {added ? `${added} item${added === 1 ? '' : 's'} added to ticket ${ticket.number} in Helpdesk` : `Ticket ${ticket.number} has been generated in Helpdesk`}
        </div>
      </div>
      <div className="mt-4 rounded-lg bg-page px-4 py-3 text-[0.875rem]">
        <div className="text-muted">
          {ticket.issues.length} item{ticket.issues.length === 1 ? '' : 's'} answered No
        </div>
        <IssueList ticket={ticket} />
        <dl className="mt-3 grid grid-cols-[6.5rem_1fr] gap-x-3 gap-y-1.5 border-t border-line pt-3">
          {(
            [
              ['Category', ticketCategories(ticket)],
              ['Location', ticket.location],
              ['Assigned to', 'Facility Helpdesk team'],
              ['Raised by', `${ticket.raisedBy}, ${fmtDateTime(ticket.raisedAt)}`],
            ] as const
          ).map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-muted">{k}</dt>
              <dd className="text-ink">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Modal>
  )
}

/** The questions a ticket covers, with their comments. */
export function IssueList({ ticket }: { ticket: HelpdeskTicket }) {
  return (
    <ul className="mt-1 list-disc space-y-0.5 pl-5 text-ink">
      {ticket.issues.map((i) => (
        <li key={i.itemId}>
          {i.question}
          {i.comment && <span className="text-muted"> ({i.comment})</span>}
        </li>
      ))}
    </ul>
  )
}

/**
 * Strip with the "Raise Helpdesk Ticket" button. Shown only when a facility item is answered No.
 * One ticket per checklist: once raised, the button returns only to add items answered No later.
 */
export function HelpdeskBar({ permit, checklist, answers, className = '' }: { permit: WorkPermit; checklist: ChecklistKind; answers: Record<string, ChecklistAnswer>; className?: string }) {
  const on = useStore((s) => s.settings.features.helpdeskTickets)
  const profileId = useStore((s) => s.profileId)
  const raise = useStore((s) => s.raiseHelpdeskTicket)
  if (!on) return null
  const ticket = ticketFor(permit, checklist)
  const issues = facilityIssues((checklist === 'readiness' ? permit.readinessChecklist : permit.workChecklist).items, answers)
  const fresh = issues.filter((i) => !ticket?.issues.some((x) => x.itemId === i.itemId))
  if (!ticket && !issues.length) return null
  const canRaise = fresh.length > 0 && !!ticketSlot(permit, profileId)
  const n = `${fresh.length} facility item${fresh.length === 1 ? '' : 's'}`

  return (
    <div className={`flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg border border-[#BBDEFB] bg-[#F3F9FF] px-4 py-2.5 text-left text-[0.875rem] text-ink ${className}`} role="region" aria-label="Helpdesk ticket">
      <span className="flex items-center gap-2">
        <Ticket size={17} className="shrink-0 text-[#1565C0]" />
        {ticket ? (
          <span>
            Helpdesk ticket <strong>{ticket.number}</strong> raised for this checklist{fresh.length > 0 ? `. ${n} answered No ${fresh.length === 1 ? 'is' : 'are'} not on it yet.` : '.'}
          </span>
        ) : (
          <span>{n} answered No.</span>
        )}
      </span>
      {canRaise && (
        <Button
          size="sm"
          variant="secondary"
          icon={<Ticket size={16} />}
          onClick={() => {
            const res = raise(permit.id, checklist, answers)
            if (res) useTicketDialog.getState().show(res.ticket, res.updated ? res.added : 0)
          }}
        >
          {ticket ? `Add to ${ticket.number}` : 'Raise Helpdesk Ticket'}
        </Button>
      )}
    </div>
  )
}

/** Small label: "Helpdesk ticket HD-10421 · Open". */
export function TicketChip({ ticket, className = '' }: { ticket: HelpdeskTicket; className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full bg-[#E3F2FD] px-2.5 py-0.5 text-[0.75rem] font-semibold text-[#1565C0] ${className}`}
      title={`Raised ${fmtDateTime(ticket.raisedAt)} by ${ticket.raisedBy}`}
    >
      <Ticket size={12} /> Helpdesk ticket {ticket.number} · {ticket.status}
    </span>
  )
}

/** Tag on facility questions: a No can be reported on the checklist's Helpdesk ticket. */
export function HelpdeskTag() {
  return (
    <span
      className="ml-2 inline-flex items-center gap-1 rounded bg-[#E3F2FD] px-1.5 py-0.5 align-middle text-[0.6875rem] font-bold uppercase tracking-wide text-[#1565C0]"
      title="Facility item: if it is answered No, you can raise a Helpdesk ticket"
    >
      <Ticket size={11} /> Helpdesk
    </span>
  )
}
