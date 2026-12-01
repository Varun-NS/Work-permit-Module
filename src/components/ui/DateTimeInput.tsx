import { useMemo } from 'react'
import { Clock } from 'lucide-react'
import { openPickerOnClick } from './Field'
import { dayKey, fromInputDateTime, toInputDateTime } from '../../lib/time'
import { now } from '../../lib/clock'

const pad = (n: number) => String(n).padStart(2, '0')

/**
 * Date + time picker that is obvious to use: a date picker and a separate time dropdown
 * (24-hour hh:mm in `stepMinutes` steps). The value is an epoch ms timestamp in IST wall-clock terms.
 */
export function DateTimeInput({
  value,
  onChange,
  minDate,
  maxDate,
  timeRange,
  stepMinutes = 15,
  typedTime = false,
  invalid,
  label = 'Date and time',
}: {
  value: number | null
  onChange: (ts: number | null) => void
  /** Earliest selectable day (timestamp); time is still validated by the caller. */
  minDate?: number | null
  /** Latest selectable day (timestamp), e.g. the start day when work must end on the same day. */
  maxDate?: number | null
  /** Only offer times inside this hh:mm range (site work hours). */
  timeRange?: { start: string; end: string } | null
  stepMinutes?: number
  /** Time is typed (any minute; arrow keys change it by a minute) instead of picked from a list. */
  typedTime?: boolean
  invalid?: boolean
  label?: string
}) {
  const current = toInputDateTime(value) // yyyy-MM-ddTHH:mm
  const date = current.slice(0, 10)
  const time = current.slice(11, 16)

  const options = useMemo(() => {
    const list: string[] = []
    for (let m = 0; m < 24 * 60; m += stepMinutes) {
      const o = `${pad(Math.floor(m / 60))}:${pad(m % 60)}`
      if (!timeRange || (o >= timeRange.start && o <= timeRange.end)) list.push(o)
    }
    if (time && !list.includes(time)) list.push(time) // keep an off-grid or out-of-range value visible (validation explains it)
    return list.sort()
  }, [stepMinutes, time, timeRange])

  /** Default time when only a date is chosen: next step after now for today, otherwise 09:00 (kept inside timeRange). */
  const defaultTime = (d: string) => {
    const t = now()
    let v = '09:00'
    if (d === dayKey(t)) {
      const nextStep = Math.ceil(t / (stepMinutes * 60_000)) * stepMinutes * 60_000
      v = dayKey(nextStep) === d ? toInputDateTime(nextStep).slice(11, 16) : '23:45'
    }
    if (timeRange && v < timeRange.start) v = timeRange.start
    if (timeRange && v > timeRange.end) v = timeRange.end
    return v
  }

  const border = invalid ? 'wp-invalid' : ''
  return (
    <div className={`grid gap-2 ${typedTime ? 'grid-cols-[1fr_9.5rem]' : 'grid-cols-[1fr_118px]'}`} role="group" aria-label={label}>
      <input
        type="date"
        onClick={openPickerOnClick}
        className={`wp-input cursor-pointer ${border}`}
        aria-label={`${label}: date`}
        value={date}
        min={minDate ? dayKey(minDate) : undefined}
        max={maxDate ? dayKey(maxDate) : undefined}
        onChange={(e) => {
          const d = e.target.value
          if (!d) return onChange(null)
          onChange(fromInputDateTime(`${d}T${time || defaultTime(d)}`))
        }}
      />
      {typedTime ? (
        <input
          type="time"
          step={60}
          className={`wp-input ${border}`}
          aria-label={`${label}: time`}
          value={time}
          onChange={(e) => {
            const t = e.target.value
            if (!/^\d{2}:\d{2}$/.test(t)) return
            const d = date || dayKey(minDate && minDate > now() ? minDate : now())
            onChange(fromInputDateTime(`${d}T${t}`))
          }}
        />
      ) : (
      <div className="relative">
        <Clock size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <select
          className={`wp-input pl-9 pr-7 ${border} ${time ? '' : 'text-[#8a8a99]'}`}
          aria-label={`${label}: time`}
          value={time}
          onChange={(e) => {
            const t = e.target.value
            if (!t) return
            const d = date || dayKey(minDate && minDate > now() ? minDate : now())
            onChange(fromInputDateTime(`${d}T${t}`))
          }}
        >
          {!time && <option value="">hh:mm</option>}
          {options.map((o) => (
            <option key={o} value={o} className="text-ink">
              {o}
            </option>
          ))}
        </select>
      </div>
      )}
    </div>
  )
}
