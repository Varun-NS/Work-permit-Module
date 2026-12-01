import { useState } from 'react'
import type { WorkPermit } from '../../../types'
import { Modal } from '../../../components/ui/Modal'
import { Button } from '../../../components/ui/Button'
import { Field, Textarea } from '../../../components/ui/Field'
import { TRANSITION_BY_KEY, type ActionKey } from '../../../store/lifecycle'
import { ACTION_UI } from '../actionMeta'
import { useRunAction } from '../useRunAction'
import { ErrorBox, PermitSummary } from './shared'

/** Confirm-style and reason-style actions (approve, issue, validate, start, reject, send back, suspend, cancel, reopen). */
export function ActionModal({ permit, actionKey, onClose }: { permit: WorkPermit; actionKey: ActionKey; onClose: () => void }) {
  const def = TRANSITION_BY_KEY[actionKey]
  const ui = ACTION_UI[actionKey]
  const run = useRunAction(permit.id)
  const [comment, setComment] = useState('')
  const [error, setError] = useState('')
  const [tried, setTried] = useState(false)
  const Icon = ui.icon
  const required = def.reason === 'required'
  const missing = required && !comment.trim()

  const submit = () => {
    setTried(true)
    if (missing) return setError(`${ui.reasonLabel ?? 'A reason'} is required.`)
    const res = run(actionKey, { comment })
    if (!res.ok) return setError(res.error)
    onClose()
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={def.key === 'startWork' ? 'Work Checklist' : def.label}
      icon={<Icon size={22} />}
      size="md"
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button variant={ui.danger ? 'danger' : 'primary'} size="sm" icon={<Icon size={16} />} onClick={submit}>
            {ui.button ?? def.label}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <PermitSummary permit={permit} />
        {def.confirmText && <p className="text-center text-[1.125rem] font-semibold text-ink">{def.confirmText}</p>}
        {ui.note && <p className="text-[0.875rem] text-muted">{ui.note}</p>}
        {def.reason !== 'none' && (
          <Field label={required ? ui.reasonLabel ?? 'Reason' : 'Comment (optional)'} required={required} error={tried && missing ? 'This field is required' : undefined}>
            <Textarea
              autoFocus={required}
              rows={3}
              maxLength={500}
              value={comment}
              invalid={tried && missing}
              placeholder={required ? ui.reasonPlaceholder : 'Add a note for the status log'}
              onChange={(e) => {
                setComment(e.target.value)
                setError('')
              }}
            />
          </Field>
        )}
        <ErrorBox>{error}</ErrorBox>
      </div>
    </Modal>
  )
}
