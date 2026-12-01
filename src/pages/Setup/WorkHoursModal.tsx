import { useState } from 'react'
import { BellRing, Clock, X } from 'lucide-react'
import type { WorkHours } from '../../types'
import { Field, Select } from '../../components/ui/Field'
import { Toggle } from '../../components/ui/misc'
import { showSuccess } from '../../components/ui/SuccessDialog'
import { useStore } from '../../store/useStore'
import { validateWorkHours, workHoursLabel } from '../../store/workHours'
import { FormModal } from './common'

const pad = (n: number) => String(n).padStart(2, '0')
const STEPS: string[] = []
for (let m = 0; m < 24 * 60; m += 15) STEPS.push(`${pad(Math.floor(m / 60))}:${pad(m % 60)}`)
const START_OPTIONS = STEPS.map((t) => ({ value: t, label: t }))
const END_OPTIONS = [...STEPS.slice(1), '23:59'].map((t) => ({ value: t, label: t }))

/** Edit the site work hours: daily window and who is alerted when work is still open at the end of it. */
export function WorkHoursModal({ onClose }: { onClose: () => void }) {
  const settings = useStore((s) => s.settings)
  const masters = useStore((s) => s.masters)
  const updateSettings = useStore((s) => s.updateSettings)
  const [d, setD] = useState<WorkHours>(() => structuredClone(settings.workHours))
  const [tried, setTried] = useState(false)
  const errors = validateWorkHours(d, masters.employees)
  const err = (k: keyof typeof errors) => (tried ? errors[k] : undefined)

  const people = d.notifyEmployeeIds.map((id) => masters.employees.find((e) => e.id === id)).filter((e) => !!e)
  const addable = masters.employees.filter((e) => e.active && !d.notifyEmployeeIds.includes(e.id))
  const activeNames = people.filter((p) => p.active).map((p) => p.name)

  const save = () => {
    setTried(true)
    if (Object.keys(errors).length) return
    updateSettings({ workHours: d })
    onClose()
    showSuccess({
      title: 'Site Work Hours',
      message: 'Site work hours updated successfully',
      detail: (
        <>
          Work allowed <strong className="text-ink">{workHoursLabel(d)}</strong>, starting and ending on the same day. Alerts go to {activeNames.join(', ')}
          {d.notifyPermitPeople ? ", plus each permit's requester and issuer" : ''}.
          <br />
          Applies to new permits, edits and extensions straight away. Permits created earlier keep their times.
        </>
      ),
    })
  }

  return (
    <FormModal title="Site Work Hours" icon={<Clock size={22} />} editing tried={tried} errorCount={Object.keys(errors).length} onSave={save} onClose={onClose}>
      <p className="mb-5 rounded-lg bg-page px-4 py-3 text-[0.875rem] leading-relaxed text-ink">
        Work at <strong>{masters.site.name}</strong> is allowed only inside these hours. Every permit's planned start and end must fall inside them on the{' '}
        <strong>same day</strong>. Extensions follow the same rule and Start Work is blocked outside them.
      </p>

      <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
        <Field label="Work allowed from" required error={err('start')}>
          <Select value={d.start} placeholder={false} options={START_OPTIONS} onChange={(e) => setD({ ...d, start: e.target.value })} invalid={!!err('start')} />
        </Field>
        <Field label="Work must end by" required error={err('end')}>
          <Select value={d.end} placeholder={false} options={END_OPTIONS} onChange={(e) => setD({ ...d, end: e.target.value })} invalid={!!err('end')} />
        </Field>
      </div>

      <div className="mt-7 border-t border-line pt-5">
        <div className="mb-1 flex items-center gap-2 text-[1.0625rem] font-semibold text-ink">
          <BellRing size={18} className="text-[#E65100]" /> Alert if work is not closed by {d.end}
        </div>
        <p className="mb-4 text-[0.8125rem] text-muted">
          At {d.end} each day, every permit that is still open (not Closed, Rejected, Cancelled or Expired) raises one alert to these people.
        </p>

        <Field label="People to alert" required group error={err('people')}>
          <div className={`rounded-lg border p-3 ${err('people') ? 'border-[#E53935]' : 'border-input'}`}>
            {people.length === 0 ? (
              <p className="px-1 py-1 text-[0.875rem] text-muted">Nobody yet. Add at least one person below.</p>
            ) : (
              <ul className="flex flex-wrap gap-2" aria-label="People to alert">
                {people.map((p) => (
                  <li key={p.id} className={`inline-flex items-center gap-2 rounded-full py-1 pl-3 pr-1 text-[0.875rem] ${p.active ? 'bg-lavender text-ink' : 'bg-[#fdecec] text-[#B71C1C]'}`}>
                    <span>
                      <strong className="font-semibold">{p.name}</strong>
                      <span className="text-muted"> · {p.designation}</span>
                      {!p.active && ' (inactive, will not be alerted)'}
                    </span>
                    <button
                      type="button"
                      aria-label={`Remove ${p.name}`}
                      onClick={() => setD({ ...d, notifyEmployeeIds: d.notifyEmployeeIds.filter((x) => x !== p.id) })}
                      className="flex h-6 w-6 items-center justify-center rounded-full text-muted hover:bg-white hover:text-[#C62828]"
                    >
                      <X size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-3">
              <Select
                aria-label="Add a person to alert"
                value=""
                placeholder={addable.length ? '+ Add a person…' : 'Everyone active is already on the list'}
                disabled={!addable.length}
                options={addable.map((e) => ({ value: e.id, label: `${e.name} (${e.designation})` }))}
                onChange={(e) => e.target.value && setD({ ...d, notifyEmployeeIds: [...d.notifyEmployeeIds, e.target.value] })}
              />
            </div>
          </div>
        </Field>
        <p className="mt-2 text-[0.8125rem] text-muted">People come from Setup › Employees. Add someone there first if they are not in the list.</p>

        <div className="mt-5 flex items-start justify-between gap-4 rounded-lg border border-line px-4 py-3">
          <div>
            <div className="text-[0.9375rem] font-semibold text-ink">Also alert the permit's requester and issuer</div>
            <div className="text-[0.8125rem] text-muted">The people working on that permit, in addition to the list above.</div>
          </div>
          <Toggle checked={d.notifyPermitPeople} label="Also alert the permit's requester and issuer" onChange={(v) => setD({ ...d, notifyPermitPeople: v })} />
        </div>

        {activeNames.length > 0 && !errors.start && !errors.end && (
          <p className="mt-4 rounded-lg bg-[#FFF8E6] px-4 py-3 text-[0.8125rem] text-[#6b4d00]">
            Example: a permit planned for today must run between {d.start} and {d.end}. If it is still open at {d.end}, {activeNames.join(', ')}
            {d.notifyPermitPeople ? " and the permit's requester and issuer" : ''} get an alert. Demo profiles also see it in My Work Area; everyone else gets the
            (simulated) email.
          </p>
        )}
      </div>
    </FormModal>
  )
}
