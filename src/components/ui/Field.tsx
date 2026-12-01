import type { InputHTMLAttributes, MouseEvent, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'

export function Field({
  label,
  required,
  error,
  hint,
  children,
  className = '',
  group,
}: {
  label: ReactNode
  required?: boolean
  error?: string
  hint?: ReactNode
  children: ReactNode
  className?: string
  /** Render as a div (for radio groups / custom controls that must not be wrapped in a label). */
  group?: boolean
}) {
  const Tag = group ? 'div' : 'label'
  return (
    <Tag className={`block ${className}`}>
      <span className="mb-2 block text-[1.0625rem] text-ink">
        {label}
        {required && <span className="ml-2 text-[#E53935]">*</span>}
      </span>
      {children}
      {hint && <span className="mt-1 block text-[0.8125rem] text-muted">{hint}</span>}
      {error && <span className="mt-1 block text-[0.8125rem] text-[#D32F2F]">{error}</span>}
    </Tag>
  )
}

const PICKER_TYPES = new Set(['date', 'datetime-local', 'time', 'month', 'week'])

/**
 * Browsers only open the calendar from the small icon on date fields. Open it on a click
 * anywhere in the field instead (typing still works). Safe no-op where showPicker is unsupported.
 */
export function openPickerOnClick(e: MouseEvent<HTMLInputElement>) {
  const el = e.currentTarget
  if (!PICKER_TYPES.has(el.type) || el.readOnly || el.disabled) return
  try {
    el.showPicker?.()
  } catch {
    // e.g. already open, or not allowed in this context: the icon still works
  }
}

export function Input({ invalid, className = '', onClick, ...rest }: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  const picker = !!rest.type && PICKER_TYPES.has(rest.type)
  return (
    <input
      className={`wp-input ${picker && !rest.readOnly && !rest.disabled ? 'cursor-pointer' : ''} ${invalid ? 'wp-invalid' : ''} ${className}`}
      onClick={(e) => {
        onClick?.(e)
        openPickerOnClick(e)
      }}
      {...rest}
    />
  )
}

export function Textarea({ invalid, className = '', ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }) {
  return <textarea rows={3} className={`wp-input ${invalid ? 'wp-invalid' : ''} ${className}`} {...rest} />
}

export interface Option {
  value: string
  label: string
}

export function Select({
  options,
  placeholder = 'Select',
  invalid,
  className = '',
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement> & { options: Option[]; placeholder?: string | false; invalid?: boolean }) {
  const empty = rest.value === '' || rest.value === undefined
  return (
    <select className={`wp-input ${empty ? 'text-[#8a8a99]' : ''} ${invalid ? 'wp-invalid' : ''} ${className}`} {...rest}>
      {placeholder !== false && <option value="">{placeholder}</option>}
      {options.map((o) => (
        <option key={o.value} value={o.value} className="text-ink">
          {o.label}
        </option>
      ))}
    </select>
  )
}

export function RadioGroup<T extends string>({
  name,
  value,
  options,
  onChange,
  disabled,
}: {
  name: string
  value: T
  options: { value: T; label: string; disabled?: boolean }[]
  onChange: (v: T) => void
  disabled?: boolean
}) {
  return (
    <div className="flex h-[2.875rem] flex-wrap items-center gap-6">
      {options.map((o) => (
        <label key={o.value} className={`inline-flex items-center gap-2 text-[0.9375rem] ${o.disabled || disabled ? 'text-muted' : ''}`}>
          <input
            type="radio"
            name={name}
            checked={value === o.value}
            disabled={o.disabled || disabled}
            onChange={() => onChange(o.value)}
            className="h-4 w-4 accent-navy"
          />
          {o.label}
        </label>
      ))}
    </div>
  )
}

/** Label/value pair used on detail cards ("Type of Work" over "Mechanical"). */
export function InfoItem({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="text-[0.8125rem] text-muted">{label}</div>
      <div className="mt-0.5 break-words text-[0.9375rem] font-semibold text-ink">{value === '' || value == null ? '-' : value}</div>
    </div>
  )
}

/** "**Bold label**: value" lines used in table cells. */
export function LabelLine({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="leading-[1.75]">
      <span className="font-semibold">{label}</span>: {value === '' || value == null ? 'NA' : value}
    </div>
  )
}
