import { useState } from 'react'
import type { WorkPermit } from '../../../types'
import { Modal } from '../../../components/ui/Modal'
import { Button } from '../../../components/ui/Button'
import { Field, Textarea } from '../../../components/ui/Field'
import { useStore } from '../../../store/useStore'
import { checkExtension } from '../../../store/lifecycle'
import { fmtDateTime, fmtDuration } from '../../../lib/time'
import { useNow } from '../../../lib/useNow'
import { workHoursLabel, workHoursOn } from '../../../store/workHours'
import { ACTION_UI } from '../actionMeta'
import { useRunAction } from '../useRunAction'
import { ErrorBox, PermitSummary } from './shared'

/** Approve or reject a waiting extension request (issuer by default; Setup can make it the approver). */
export function ExtensionDecisionModal({ permit, actionKey, onClose }: { permit: WorkPermit; actionKey: 'approveExtension' | 'rejectExtension'; onClose: () => void }) {
  const settings = useStore((s) => s.settings)
  const t = useNow()
  const run = useRunAction(permit.id)
  const [comment, setComment] = useState('')
  const [tried, setTried] = useState(false)
  const [error, setError] = useState('')
  const r = permit.extensionRequest
  const approve = actionKey === 'approveExtension'
  const ui = ACTION_UI[actionKey]
  const Icon = ui.icon
  if (!r) return null
  const stillValid = checkExtension(permit, r, { now: t, settings })
  const missing = !approve && !comment.trim()

  const submit = () => {
    setTried(true)
    if (missing) return setError('A reason is required.')
    const res = run(actionKey, { comment })
    if (!res.ok) return setError(res.error)
    onClose()
  }

  const row = (label: string, value: React.ReactNode) => (
    <div className="grid grid-cols-[9.5rem_1fr] gap-3 py-1.5">
      <span className="text-muted">{label}</span>
      <span className="text-ink">{value}</span>
    </div>
  )

  return (
    <Modal
      open
      onClose={onClose}
      title={approve ? 'Approve Extension' : 'Reject Extension'}
      icon={<Icon size={22} />}
      size="md"
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button variant={approve ? 'primary' : 'danger'} size="sm" icon={<Icon size={16} />} onClick={submit} disabled={approve && !!stillValid}>
            {ui.button}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <PermitSummary permit={permit} />
        <div className="rounded-lg border border-line px-4 py-2 text-[0.875rem]">
          {row('Requested by', `${r.byName}, ${fmtDateTime(r.at)}`)}
          {row('Current window', `${fmtDateTime(permit.plannedStart)} to ${fmtDateTime(permit.plannedEnd)}`)}
          {row(
            'Requested window',
            <strong>
              {fmtDateTime(r.newStart)} to {fmtDateTime(r.newEnd)} ({r.type}, {fmtDuration(r.newEnd - r.newStart)})
            </strong>,
          )}
          {row('Extra time', fmtDuration(r.newEnd - permit.plannedEnd))}
          {row('Reason', r.reason)}
          {workHoursOn(settings) && row('Site work hours', workHoursLabel(settings.workHours))}
        </div>
        {approve && stillValid && (
          <ErrorBox>
            This request can no longer be approved: {stillValid} Reject it so the requester can ask again.
          </ErrorBox>
        )}
        <Field label={approve ? 'Comment (optional)' : (ui.reasonLabel ?? 'Reason')} required={!approve} error={tried && missing ? 'This field is required' : undefined}>
          <Textarea
            autoFocus={!approve}
            rows={3}
            maxLength={500}
            value={comment}
            invalid={tried && missing}
            placeholder={approve ? 'Add a note for the status log' : ui.reasonPlaceholder}
            onChange={(e) => {
              setComment(e.target.value)
              setError('')
            }}
          />
        </Field>
        <ErrorBox>{error}</ErrorBox>
      </div>
    </Modal>
  )
}
