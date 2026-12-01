import { Fragment, type ReactNode } from 'react'
import { Link } from 'react-router'
import { ChevronRight } from 'lucide-react'
import type { PermitStatus } from '../../types'
import { STATUS_STYLE } from '../../lib/status'

export function Toggle({ checked, onChange, disabled, label }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; label?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation()
        onChange(!checked)
      }}
      className={`relative inline-flex h-[2rem] w-[3.5rem] shrink-0 items-center rounded-full border transition-colors ${
        checked ? 'border-toggle bg-toggle' : 'border-[#d6d6de] bg-white'
      } disabled:opacity-50`}
    >
      <span
        className={`absolute h-[1.75rem] w-[1.75rem] rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.35)] transition-transform ${
          checked ? 'translate-x-[1.5625rem]' : 'translate-x-[0.0625rem]'
        }`}
      />
    </button>
  )
}

/** Coloured status text under the permit id (like "Assigned" in green in Helpdesk). */
export function StatusText({ status, className = 'text-[1.0625rem]' }: { status: PermitStatus; className?: string }) {
  return (
    <span className={className} style={{ color: STATUS_STYLE[status].text }}>
      {status}
    </span>
  )
}

export function StatusBadge({ status, className = '' }: { status: PermitStatus; className?: string }) {
  const s = STATUS_STYLE[status]
  return (
    <span className={`inline-block rounded px-2.5 py-1 text-[0.8125rem] font-semibold ${className}`} style={{ background: s.bg, color: s.fg }}>
      {status}
    </span>
  )
}

export function Breadcrumb({ items }: { items: { label: string; to?: string }[] }) {
  return (
    <nav className="mb-6 flex flex-wrap items-center gap-3 text-[1.0625rem]">
      {items.map((it, i) => (
        <Fragment key={i}>
          {i > 0 && <ChevronRight size={18} className="text-ink" />}
          {it.to ? (
            <Link to={it.to} className="wp-link">
              {it.label}
            </Link>
          ) : (
            <span className="text-ink">{it.label}</span>
          )}
        </Fragment>
      ))}
    </nav>
  )
}

/** Hover tooltip. Wraps inline content. */
export function Tooltip({ text, children, side = 'bottom', className = '' }: { text?: ReactNode; children: ReactNode; side?: 'top' | 'bottom'; className?: string }) {
  if (!text) return <>{children}</>
  return (
    <span className={`group relative inline-flex ${className}`}>
      {children}
      <span
        className={`pointer-events-none absolute right-0 z-50 hidden w-max max-w-[17.5rem] rounded-md bg-[#2b2b3a] px-3 py-2 text-[0.8125rem] leading-snug text-white shadow-lg group-hover:block ${
          side === 'bottom' ? 'top-full mt-2' : 'bottom-full mb-2'
        }`}
      >
        {text}
      </span>
    </span>
  )
}

export function EmptyState({ icon, title, children }: { icon?: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
      {icon && <div className="text-input">{icon}</div>}
      <div className="text-[1.125rem] font-semibold text-ink">{title}</div>
      {children && <div className="max-w-[28.75rem] text-[0.9375rem] text-muted">{children}</div>}
    </div>
  )
}
