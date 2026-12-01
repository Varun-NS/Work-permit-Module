import { useState } from 'react'
import { CalendarClock, CalendarPlus } from 'lucide-react'
import type { Extension, TypeOfRequest, WorkPermit } from '../../../types'
import { Modal } from '../../../components/ui/Modal'
import { Button } from '../../../components/ui/Button'
import { Field, Input, RadioGroup, Select, Textarea } from '../../../components/ui/Field'
import { DateTimeInput } from '../../../components/ui/DateTimeInput'
import { useStore } from '../../../store/useStore'
import { fmtDateTime, fmtDuration, fmtTime, HOUR, MIN, istAt } from '../../../lib/time'
import { now } from '../../../lib/clock'
import { actorFor, SLOT_LABEL } from '../../../store/lifecycle'
import { PROFILE_BY_ID } from '../../../data/profiles'
import { useRunAction } from '../useRunAction'
import { toMinutes, workHoursLabel, workHoursOn } from '../../../store/workHours'
import { ErrorBox, PermitSummary } from './shared'

const q15 = (ts: number) => Math.ceil(ts / (15 * MIN)) * (15 * MIN)

/**
 * Extend (documented: Type, Type of Request, new Planned Start and End) and Request Extension
 * (proposed: the same form plus a mandatory reason; the issuer or approver decides).
 * With site work hours on, the new window must stay inside the hours on one day; quick picks help.
 */
export function ExtendModal({ permit, request = false, onClose }: { permit: WorkPermit; request?: boolean; onClose: () => void }) {
  const settings = useStore((s) => s.settings)
  const workHours = workHoursOn(settings) ? settings.workHours : null
  const run = useRunAction(permit.id)
  const t0 = now()
  /** Closing time of today's site work hours (null when the rule is off). */
  const closing = workHours ? istAt(t0, 0, Math.floor(toMinutes(workHours.end) / 60), toMinutes(workHours.end) % 60) : null
  const base = Math.max(permit.plannedEnd, t0)

  const [type, setType] = useState<Extension['type']>('Current Date')
  const [typeOfRequest, setTypeOfRequest] = useState<TypeOfRequest>(permit.typeOfRequest)
  const [futureStart, setFutureStart] = useState<number | null>(q15(Math.max(t0, permit.plannedStart)))
  const [end, setEnd] = useState<number | null>(() => {
    const suggested = q15(base + 2 * HOUR)
    return closing && closing > base ? Math.min(suggested, closing) : suggested
  })
  const [reason, setReason] = useState('')
  const [tried, setTried] = useState(false)
  const [error, setError] = useState('')

  const start = type === 'Current Date' ? t0 : futureStart
  const used = permit.extensions.length
  const limitText = settings.features.extensionLimit ? `Extension ${used + 1} of ${settings.maxExtensions} allowed.` : `Extension ${used + 1}.`
  const approverSlot = settings.extensionApprover ?? 'issuer'
  const approver = PROFILE_BY_ID[actorFor(permit, approverSlot)]
  const maxEnd = Math.min(closing ?? Infinity, t0 + permit.maxDurationHours * HOUR)
  const noTimeLeftToday = type === 'Current Date' && closing !== null && base >= closing

  const quick: { label: string; value: number }[] =
    type === 'Current Date'
      ? [
          { label: '+30 min', value: q15(base + 30 * MIN) },
          { label: '+1 hour', value: q15(base + HOUR) },
          { label: '+2 hours', value: q15(base + 2 * HOUR) },
          ...(closing && closing > base ? [{ label: `Until ${workHours!.end} (end of work hours)`, value: closing }] : []),
        ].filter((q, i, a) => q.value > base && q.value <= maxEnd && a.findIndex((x) => x.value === q.value) === i)
      : []

  const submit = () => {
    setTried(true)
    if (!start || !end) return setError('Planned Start Time and Planned End Time are required.')
    if (request && !reason.trim()) return setError('Please say why more time is needed.')
    const res = run(request ? 'requestExtension' : 'extend', {
      extend: { type, typeOfRequest, newStart: type === 'Current Date' ? now() : start, newEnd: end },
      comment: reason,
    })
    if (!res.ok) return setError(res.error)
    onClose()
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={request ? 'Request Extension' : 'Extend'}
      icon={request ? <CalendarPlus size={22} /> : <CalendarClock size={22} />}
      size="lg"
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" onClick={submit}>
            {request ? 'Send Request' : 'Extend'}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <PermitSummary permit={permit} />
        <div className="rounded-lg bg-page px-4 py-3 text-[0.875rem] text-ink">
          Current window: <strong>{fmtDateTime(permit.plannedStart)}</strong> to <strong>{fmtDateTime(permit.plannedEnd)}</strong>. {limitText} Max{' '}
          {permit.maxDurationHours} h per window.
          {workHours && (
            <span className="mt-1 block">
              Site work hours: <strong>{workHoursLabel(workHours)}</strong>. The new window must stay inside these hours on one day.
              {type === 'Current Date' && closing && !noTimeLeftToday && (
                <>
                  {' '}
                  Latest end today: <strong>{fmtTime(closing)}</strong>.
                </>
              )}
            </span>
          )}
          {request && (
            <span className="mt-1 block">
              {approver.name} ({SLOT_LABEL[approverSlot]}) will be asked to approve. The current window stays until then.
            </span>
          )}
        </div>
        {noTimeLeftToday && (
          <p role="alert" className="rounded-lg border border-[#f3d18a] bg-[#FFF8E6] px-4 py-3 text-[0.875rem] text-[#6b4d00]">
            No more time is available today: the permit already runs until the end of site work hours ({workHours!.end}). Choose <strong>Future Date</strong> to continue
            on another work day.
          </p>
        )}
        <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
          <Field label="Type" group>
            <RadioGroup
              name="extType"
              value={type}
              onChange={(v) => {
                setType(v)
                setError('')
              }}
              options={[
                { value: 'Current Date', label: 'Current Date' },
                { value: 'Future Date', label: 'Future Date' },
              ]}
            />
          </Field>
          <Field label="Planned Start Time" required group>
            {type === 'Current Date' ? (
              <Input value={`${fmtDateTime(t0)} (now)`} readOnly />
            ) : (
              <DateTimeInput label="Planned Start Time" value={futureStart} minDate={t0} timeRange={workHours} onChange={setFutureStart} />
            )}
          </Field>
          <Field label="Type of Request">
            <Select
              value={typeOfRequest}
              placeholder={false}
              onChange={(e) => setTypeOfRequest(e.target.value as TypeOfRequest)}
              options={[
                { value: 'Normal', label: 'Normal' },
                { value: 'Emergency', label: 'Emergency' },
              ]}
            />
          </Field>
          <Field label="Planned End Time" required group hint={start && end && end > start ? `Window ${fmtDuration(end - start)}` : undefined}>
            <DateTimeInput label="Planned End Time" value={end} minDate={start} maxDate={workHours ? start : undefined} timeRange={workHours} onChange={setEnd} />
            {quick.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2" aria-label="Quick choices">
                {quick.map((q) => (
                  <button
                    key={q.label}
                    type="button"
                    onClick={() => {
                      setEnd(q.value)
                      setError('')
                    }}
                    className={`rounded-full border px-3 py-1 text-[0.8125rem] ${end === q.value ? 'border-navy bg-lavender font-semibold text-navy' : 'border-input text-ink hover:bg-lavender'}`}
                  >
                    {q.label}
                  </button>
                ))}
              </div>
            )}
          </Field>
        </div>
        {request ? (
          <Field label="Why is more time needed?" required error={tried && !reason.trim() ? 'This field is required' : undefined}>
            <Textarea rows={2} maxLength={500} value={reason} invalid={tried && !reason.trim()} onChange={(e) => setReason(e.target.value)} placeholder="e.g. curing time for the second coat" />
          </Field>
        ) : (
          <Field label="Comment (optional)">
            <Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why is more time needed?" />
          </Field>
        )}
        <ErrorBox>{error}</ErrorBox>
      </div>
    </Modal>
  )
}
