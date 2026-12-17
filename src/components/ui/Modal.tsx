import { useEffect, useRef, type ReactNode } from 'react'

import { createPortal } from 'react-dom'
import { CircleX } from 'lucide-react'

/** Open modals, bottom to top. Only the top one handles Escape (nested photo / detail pop-ups). */
const stack: number[] = []
let seq = 0

interface Props {
  open: boolean
  onClose: () => void
  title: ReactNode
  icon?: ReactNode
  children: ReactNode
  footer?: ReactNode
  size?: 'sm' | 'md' | 'lg' | 'xl'
  /** Full-screen on phones (checklists, signature). */
  mobileFull?: boolean
  hideCancel?: boolean
}

const WIDTH = { sm: 'sm:max-w-[27.5rem]', md: 'sm:max-w-[37.5rem]', lg: 'sm:max-w-[48.75rem]', xl: 'sm:max-w-[62.5rem]' }

export function Modal({ open, onClose, title, icon, children, footer, size = 'md', mobileFull, hideCancel }: Props) {
  const onCloseRef = useRef(onClose)
  const dialogRef = useRef<HTMLDivElement>(null)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!open) return
    const id = ++seq
    stack.push(id)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && stack[stack.length - 1] === id) {
        e.stopPropagation()
        onCloseRef.current()
      }
    }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    // Keyboard focus moves into the pop-up (so Enter cannot press the button behind it) and back afterwards.
    const before = document.activeElement
    const dialog = dialogRef.current
    const inside = !!dialog?.contains(before)
    if (!inside) dialog?.focus({ preventScroll: true })
    return () => {
      window.removeEventListener('keydown', onKey)
      stack.splice(stack.indexOf(id), 1)
      if (stack.length === 0) document.body.style.overflow = ''
      const lost = !document.activeElement || document.activeElement === document.body || !!dialog?.contains(document.activeElement)
      if (!inside && lost && before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true })
    }
  }, [open])

  if (!open) return null

  const shell = mobileFull
    ? 'h-full w-full rounded-none sm:h-auto sm:max-h-[90vh] sm:rounded-2xl'
    : 'max-h-[92vh] w-[calc(100%-24px)] rounded-2xl'

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 sm:p-6" onMouseDown={onClose}>
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        className={`wp-anim-in flex outline-none flex-col bg-white shadow-2xl ${shell} ${WIDTH[size]}`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3 text-[1.25rem] font-semibold text-navy">
            {icon}
            <span>{title}</span>
          </div>
          {!hideCancel && (
            <button
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#c9c9d4] px-3 py-1 text-sm text-muted hover:bg-page"
            >
              Cancel <CircleX size={15} />
            </button>
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line px-5 py-4 sm:px-6">{footer}</div>
        )}
      </div>
    </div>,
    document.body,
  )
}

/** Grey summary box used inside action modals (description, reference, vendor). */
export function SummaryBox({ rows }: { rows: { label?: string; value: ReactNode; bold?: boolean }[] }) {
  return (
    <div className="flex items-start gap-4 rounded-lg border-l-4 border-[#6b6b80] bg-[#F1F2F7] px-5 py-4">
      <div className="space-y-1 text-[0.9375rem]">
        {rows.map((r, i) => (
          <div key={i} className={r.bold ? 'font-semibold text-ink' : 'text-ink'}>
            {r.label && <span className="font-semibold">{r.label} : </span>}
            {r.value}
          </div>
        ))}
      </div>
    </div>
  )
}
