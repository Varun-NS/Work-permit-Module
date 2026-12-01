import { useState } from 'react'
import { CircleCheckBig, Flame, ShieldCheck } from 'lucide-react'
import { VendorVerificationView } from '../../../components/permit/VendorVerification'
import type { WorkPermit } from '../../../types'
import { Modal } from '../../../components/ui/Modal'
import { Button } from '../../../components/ui/Button'
import { Field, Input, Textarea } from '../../../components/ui/Field'
import { DateTimeInput } from '../../../components/ui/DateTimeInput'
import { useStore } from '../../../store/useStore'
import { fmtDateTime } from '../../../lib/time'
import { now } from '../../../lib/clock'
import { useRunAction } from '../useRunAction'
import { ErrorBox, PermitSummary } from './shared'

/** Review & Close. Hot Work (fire watch required) needs "done by" and "completed at". */
export function CloseModal({ permit, onClose }: { permit: WorkPermit; onClose: () => void }) {
  const settings = useStore((s) => s.settings)
  const run = useRunAction(permit.id)
  const needFireWatch = permit.fireWatchRequired && settings.features.fireWatchOnClose
  const verification = settings.features.vendorPhotos ? permit.work?.verification : undefined
  /** The tick is needed only when there are photos to check. */
  const needCheck = !!verification?.photos.length
  const [checked, setChecked] = useState(false)
  const [by, setBy] = useState('')
  const [at, setAt] = useState<number | null>(Math.floor(now() / 60000) * 60000)
  const [comment, setComment] = useState('')
  const [tried, setTried] = useState(false)
  const [error, setError] = useState('')

  const submit = () => {
    setTried(true)
    if (needCheck && !checked) return setError('Confirm that you have checked the vendor photo and ID card.')
    if (needFireWatch && (!by.trim() || !at)) return setError('"Fire watch done by" and "Fire watch completed at" are mandatory for this permit type.')
    const res = run('close', { comment, vendorChecked: checked, fireWatch: needFireWatch && at ? { by, at } : undefined })
    if (!res.ok) return setError(res.error)
    onClose()
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Review & Close"
      icon={<CircleCheckBig size={22} />}
      size={verification ? 'lg' : 'md'}
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" onClick={submit}>
            Close Permit
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <PermitSummary permit={permit} />
        <p className="text-[0.875rem] text-muted">
          Work ended at {fmtDateTime(permit.actualEnd)}. Closing confirms the work checklist has been reviewed and the area is safe to hand back.
        </p>
        {verification && (
          <div className={`rounded-xl border p-4 ${tried && needCheck && !checked ? 'border-[#E53935]' : 'border-line'}`}>
            <div className="mb-3 flex items-center gap-2 text-[0.9375rem] font-semibold text-navy">
              <ShieldCheck size={18} /> Vendor verification
            </div>
            <VendorVerificationView v={verification} size={84} />
            {!needCheck && <p className="mt-3 text-[0.8125rem] text-muted">No photos were taken at completion, so there is nothing to confirm.</p>}
            {needCheck && (
            <label className="mt-4 flex cursor-pointer items-start gap-2.5 text-[0.875rem] text-ink">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 accent-[#2E3192]"
                checked={checked}
                onChange={(e) => {
                  setChecked(e.target.checked)
                  setError('')
                }}
              />
              <span>
                I have checked the vendor photo and ID card: the person and credentials match the vendor on this permit. <span className="text-[#E53935]">*</span>
              </span>
            </label>
            )}
          </div>
        )}
        {needFireWatch && (
          <div className="rounded-xl border border-[#ffd8b0] bg-[#FFF6EC] p-4">
            <div className="mb-3 flex items-center gap-2 text-[0.9375rem] font-semibold text-[#B45309]">
              <Flame size={18} /> Fire watch (Hot Work)
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Fire watch done by" required error={tried && !by.trim() ? 'This field is required' : undefined}>
                <Input value={by} onChange={(e) => {
                    setBy(e.target.value)
                    setError('')
                  }} placeholder="Name (and company)" invalid={tried && !by.trim()} />
              </Field>
              <Field label="Fire watch completed at" required group error={tried && !at ? 'This field is required' : undefined}>
                <DateTimeInput
                  label="Fire watch completed at"
                  value={at}
                  typedTime
                  minDate={permit.actualEnd}
                  onChange={(ts) => {
                    setAt(ts)
                    setError('')
                  }}
                  invalid={tried && !at}
                />
              </Field>
            </div>
          </div>
        )}
        <Field label="Review remarks (optional)">
          <Textarea rows={2} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="e.g. Area inspected, no hot spots" />
        </Field>
        <ErrorBox>{error}</ErrorBox>
      </div>
    </Modal>
  )
}
