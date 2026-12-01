import type { ReactNode } from 'react'

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-line bg-white ${className}`}>{children}</div>
}

/** Card title row, e.g. "Results (343)" with links on the right. */
export function CardHeader({ title, right, className = '' }: { title: ReactNode; right?: ReactNode; className?: string }) {
  return (
    <div className={`flex flex-wrap items-center justify-between gap-3 px-6 py-5 ${className}`}>
      <h2 className="text-[1.125rem] font-normal text-ink">{title}</h2>
      {right && <div className="flex flex-wrap items-center gap-x-8 gap-y-2">{right}</div>}
    </div>
  )
}

export function PageTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <h1 className="text-title font-normal text-navy">{children}</h1>
      {right && <div className="flex items-center gap-3">{right}</div>}
    </div>
  )
}
