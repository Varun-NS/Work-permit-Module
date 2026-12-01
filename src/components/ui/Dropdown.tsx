import { useEffect, useRef, useState, type ReactNode } from 'react'

/** Click-to-open popover anchored to a trigger. Closes on outside click / Esc. */
export function Dropdown({
  trigger,
  children,
  align = 'right',
  placement = 'down',
  className = '',
  panelClassName = '',
}: {
  trigger: (open: boolean, toggle: () => void) => ReactNode
  children: (close: () => void) => ReactNode
  align?: 'left' | 'right'
  placement?: 'down' | 'up'
  className?: string
  panelClassName?: string
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])
  return (
    <div ref={ref} className={`relative ${className}`}>
      {trigger(open, () => setOpen((o) => !o))}
      {open && (
        <div
          className={`wp-anim-in absolute z-50 rounded-xl border border-line bg-white py-1 shadow-xl ${placement === 'down' ? 'top-full mt-2' : 'bottom-full mb-2'} ${
            align === 'right' ? 'right-0' : 'left-0'
          } ${panelClassName}`}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  )
}

export function MenuItem({
  icon,
  children,
  onClick,
  disabled,
  hint,
  danger,
}: {
  icon?: ReactNode
  children: ReactNode
  onClick?: () => void
  disabled?: boolean
  hint?: ReactNode
  danger?: boolean
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`flex w-full items-start gap-3 px-4 py-2.5 text-left text-[0.9375rem] ${
        disabled ? 'cursor-not-allowed text-[#a5a5b2]' : danger ? 'text-[#C62828] hover:bg-[#fdecec]' : 'text-ink hover:bg-lavender'
      }`}
    >
      {icon && <span className="mt-0.5 shrink-0">{icon}</span>}
      <span className="flex-1">
        {children}
        {hint && <span className="mt-0.5 block text-[0.75rem] text-muted">{hint}</span>}
      </span>
    </button>
  )
}
