import { create } from 'zustand'
import { BellRing, CircleCheck, CircleX, Info, Mail, X } from 'lucide-react'

export type ToastKind = 'success' | 'info' | 'mail' | 'warning' | 'error'

interface ToastItem {
  id: number
  kind: ToastKind
  text: string
}

interface ToastState {
  items: ToastItem[]
  push: (kind: ToastKind, text: string, ms?: number) => void
  dismiss: (id: number) => void
}

let seq = 1

export const useToasts = create<ToastState>((set, get) => ({
  items: [],
  push: (kind, text, ms = 5000) => {
    const id = seq++
    set({ items: [...get().items, { id, kind, text }].slice(-4) })
    window.setTimeout(() => get().dismiss(id), ms)
  },
  dismiss: (id) => set({ items: get().items.filter((t) => t.id !== id) }),
}))

export const toast = {
  success: (t: string) => useToasts.getState().push('success', t, 5000),
  info: (t: string) => useToasts.getState().push('info', t, 5000),
  mail: (t: string) => useToasts.getState().push('mail', t, 6500),
  warning: (t: string) => useToasts.getState().push('warning', t, 8000),
  error: (t: string) => useToasts.getState().push('error', t, 7000),
}

const STYLE: Record<ToastKind, { icon: typeof Info; heading: string; edge: string; ic: string; tint: string }> = {
  success: { icon: CircleCheck, heading: 'Success', edge: 'border-l-[#2E9E44]', ic: 'text-[#2E9E44] bg-[#E8F5E9]', tint: 'text-[#1B5E20]' },
  info: { icon: Info, heading: 'Information', edge: 'border-l-navy', ic: 'text-navy bg-lavender', tint: 'text-navy' },
  mail: { icon: Mail, heading: 'Email sent', edge: 'border-l-[#5C6BC0]', ic: 'text-[#3949AB] bg-[#E8EAF6]', tint: 'text-[#283593]' },
  warning: { icon: BellRing, heading: 'Attention', edge: 'border-l-[#F57C00]', ic: 'text-[#E65100] bg-[#FFF3E0]', tint: 'text-[#BF360C]' },
  error: { icon: CircleX, heading: 'Action needed', edge: 'border-l-[#D32F2F]', ic: 'text-[#C62828] bg-[#FDECEC]', tint: 'text-[#B71C1C]' },
}

/**
 * Notifications appear at the top centre, just below the header, where they are hard to miss.
 * They are click-through (only the close button takes clicks) so they never block the page underneath.
 */
export function ToastHost() {
  const { items, dismiss } = useToasts()
  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print pointer-events-none fixed inset-x-3 top-[calc(var(--spacing-header)+0.5rem)] z-[200] flex flex-col items-center gap-2.5 md:left-1/2 md:right-auto md:w-[32.5rem] md:-translate-x-1/2"
    >
      {items.map((t) => {
        const s = STYLE[t.kind]
        const Icon = s.icon
        return (
          <div
            key={t.id}
            className={`wp-toast-in flex w-full items-start gap-3 rounded-xl border border-l-[0.375rem] border-line bg-white px-4 py-3.5 shadow-[0_12px_32px_rgba(30,32,90,0.22)] ${s.edge}`}
          >
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${s.ic}`}>
              <Icon size={20} />
            </span>
            <div className="min-w-0 flex-1">
              <div className={`text-[0.8125rem] font-bold uppercase tracking-wide ${s.tint}`}>{s.heading}</div>
              <div className="mt-0.5 text-[0.9375rem] leading-snug text-ink">{t.text}</div>
            </div>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              className="pointer-events-auto -mr-1 rounded-full p-1.5 text-muted hover:bg-page hover:text-ink"
              aria-label="Dismiss notification"
            >
              <X size={17} />
            </button>
          </div>
        )
      })}
    </div>
  )
}
