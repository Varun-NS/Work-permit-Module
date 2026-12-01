import {
  Ban,
  CalendarCheck,
  CalendarClock,
  CalendarPlus,
  CalendarX,
  CircleCheck,
  CircleCheckBig,
  CirclePause,
  CirclePlay,
  CircleX,
  ClipboardCheck,
  ClipboardList,
  Pencil,
  Play,
  RotateCcw,
  ShieldCheck,
  Stamp,
  Undo2,
  type LucideIcon,
} from 'lucide-react'
import type { ActionKey } from '../../store/lifecycle'

/** UI-only presentation for each lifecycle action (icons, labels, button styles). */
export const ACTION_UI: Record<
  ActionKey,
  { icon: LucideIcon; danger?: boolean; reasonLabel?: string; reasonPlaceholder?: string; button?: string; note?: string }
> = {
  edit: { icon: Pencil },
  approve: {
    icon: CircleCheck,
    note: 'Approval does not authorise work to start. The permit must still be prepared, issued and validated.',
  },
  reject: { icon: CircleX, danger: true, reasonLabel: 'Reason for rejection', reasonPlaceholder: 'Why is this permit rejected?' },
  sendBack: { icon: Undo2, reasonLabel: 'Comment for the requester', reasonPlaceholder: 'What must the requester change?', button: 'Send Back' },
  prepare: { icon: ClipboardCheck },
  issue: { icon: Stamp, button: 'Issue Permit' },
  issuerSendBack: { icon: Undo2, reasonLabel: 'Reason for sending back', reasonPlaceholder: 'What is missing in the readiness checklist?', button: 'Send Back' },
  validate: { icon: ShieldCheck, note: 'Confirm that the site conditions match the readiness checklist before work starts.' },
  validatorSendBack: { icon: Undo2, reasonLabel: 'Reason for sending back', reasonPlaceholder: 'What did you find on site?', button: 'Send Back' },
  startWork: { icon: Play, button: 'Start' },
  submitWork: { icon: ClipboardList },
  close: { icon: CircleCheckBig, button: 'Close Permit' },
  reopen: { icon: RotateCcw, reasonLabel: 'Reason for reopening', reasonPlaceholder: 'What still needs to be done?' },
  suspend: { icon: CirclePause, danger: true, reasonLabel: 'Reason for suspension', reasonPlaceholder: 'e.g. fire alarm, unsafe act, weather' },
  resume: { icon: CirclePlay },
  cancel: { icon: Ban, danger: true, reasonLabel: 'Reason for cancellation', reasonPlaceholder: 'Why is this permit no longer needed?', button: 'Cancel Permit' },
  extend: { icon: CalendarClock },
  requestExtension: { icon: CalendarPlus, button: 'Send Request', reasonLabel: 'Why is more time needed?', reasonPlaceholder: 'e.g. curing time for the second coat' },
  withdrawExtension: { icon: Undo2, button: 'Withdraw Request' },
  approveExtension: { icon: CalendarCheck, button: 'Approve Extension' },
  rejectExtension: { icon: CalendarX, danger: true, button: 'Reject Extension', reasonLabel: 'Reason for rejection', reasonPlaceholder: 'Why can the extra time not be given?' },
}
