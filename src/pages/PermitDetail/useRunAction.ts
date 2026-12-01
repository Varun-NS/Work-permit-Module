import { useStore, type ActionOutcome, type Recipient } from '../../store/useStore'
import { TRANSITION_BY_KEY, type ActionInput, type ActionKey } from '../../store/lifecycle'
import { toast } from '../../components/ui/Toast'
import { showSuccess } from '../../components/ui/SuccessDialog'

export const mailText = (rs: Recipient[]) => `Email sent to ${rs.map((r) => `${r.name} (${r.role})`).join(' and ')}`

/** Checklist submissions get the green-tick pop-up; other actions use toasts. */
const DIALOG: Partial<Record<ActionKey, string>> = {
  prepare: 'Readiness checklist submitted successfully',
  resume: 'Readiness re-confirmed, work resumed',
  submitWork: 'Work checklist submitted successfully',
}

/** Runs a lifecycle action through the store and shows the success / simulated-email feedback. */
export function useRunAction(permitId: string) {
  const runAction = useStore((s) => s.runAction)
  return (key: ActionKey, input: ActionInput = {}): ActionOutcome => {
    const res = runAction(permitId, key, input)
    if (res.ok) {
      const def = TRANSITION_BY_KEY[key]
      const dialog = DIALOG[key]
      if (dialog) {
        showSuccess({
          title: `Work Permit ${res.permit.reference}`,
          message: dialog,
          detail: `Status: ${res.permit.status}.${res.recipients?.length ? ` ${mailText(res.recipients)}.` : ''}`,
        })
      } else {
        const changed = res.permit.status !== res.log.from
        const saysStatus = def.logAction.toLowerCase() === res.permit.status.toLowerCase()
        toast.success(`${res.permit.reference}: ${def.logAction}${changed && !saysStatus ? `. Status is now ${res.permit.status}` : ''}.`)
        if (res.recipients?.length) toast.mail(mailText(res.recipients))
      }
    }
    return res
  }
}
