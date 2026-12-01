import { create } from 'zustand'
import { Ticket } from 'lucide-react'
import type { ChecklistItem, ChecklistKind, HelpdeskTicket } from '../../types'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'
import { useStore } from '../../store/useStore'
import { fmtDateTime } from '../../lib/time'

interface TicketDialogState {
  ticket: HelpdeskTicket | null
  existing: boolean
  critical: boolean
  show: (ticket: HelpdeskTicket, existing: boolean, critical: boolean) => void
  close: () => void
}

const useTicketDialog = create<TicketDialogState>((set) => ({
  ticket: null,
  existing: false,
  critical: false,
  show: (ticket, existing, critical) => set({ ticket, existing, critical }),
  close: () => set({ ticket: null }),
}))

/** Pop-up: "A ticket has been generated in Helpdesk". Mounted once in the app shell, above other pop-ups. */
export function HelpdeskTicketHost() {
  const { ticket, existing, critical, close } = useTicketDialog()
  if (!ticket) return null
  const rows: [string, string][] = [
    ['Issue', `"${ticket.question}" answered No`],
    ['Category', ticket.category],
    ['Location', ticket.location],
    ['Assigned to', 'Facility Helpdesk team'],
    ['Raised by', `${ticket.raisedBy}, ${fmtDateTime(ticket.raisedAt)}`],
  ]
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
          {existing ? `Ticket ${ticket.number} is already open in Helpdesk` : `Ticket ${ticket.number} has been generated in Helpdesk`}
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-[6.5rem_1fr] gap-x-3 gap-y-1.5 rounded-lg bg-page px-4 py-3 text-[0.875rem]">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted">{k}</dt>
            <dd className="text-ink">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-[0.8125rem] text-muted">
        {critical
          ? 'This is a critical item, so the checklist cannot be submitted until the facility team fixes it and it is answered Yes.'
          : 'The facility team will fix this. You can carry on with the checklist.'}
      </p>
    </Modal>
  )
}

/** Returns a handler for a "No" answer: raises the ticket (once per item) and shows the pop-up. */
export function useHelpdeskNo(permitId: string, checklist: ChecklistKind) {
  const raise = useStore((s) => s.raiseHelpdeskTicket)
  return (item: ChecklistItem) => {
    const res = raise(permitId, checklist, item)
    if (res) useTicketDialog.getState().show(res.ticket, res.existing, item.critical)
  }
}

/** Small label: "Helpdesk ticket HD-10421 · Open". */
export function TicketChip({ ticket, className = '' }: { ticket: HelpdeskTicket; className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full bg-[#E3F2FD] px-2.5 py-0.5 text-[0.75rem] font-semibold text-[#1565C0] ${className}`}
      title={`${ticket.category} · raised ${fmtDateTime(ticket.raisedAt)} by ${ticket.raisedBy}`}
    >
      <Ticket size={12} /> Helpdesk ticket {ticket.number} · {ticket.status}
    </span>
  )
}

/** Tag on a checklist question that raises a ticket when answered No. */
export function HelpdeskTag() {
  return (
    <span
      className="ml-2 inline-flex items-center gap-1 rounded bg-[#E3F2FD] px-1.5 py-0.5 align-middle text-[0.6875rem] font-bold uppercase tracking-wide text-[#1565C0]"
      title='Facility item: answering "No" raises a Helpdesk ticket'
    >
      <Ticket size={11} /> Helpdesk
    </span>
  )
}
