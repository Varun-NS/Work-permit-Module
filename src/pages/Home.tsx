import { useMemo } from 'react'
import { useStartCreate } from '../components/permit/QrScan'
import { Link } from 'react-router'
import { ChevronRight, Settings } from 'lucide-react'
import { useIsAdmin, useRoleLabel } from '../store/access'
import { Card, PageTitle } from '../components/ui/Card'
import { StatusText } from '../components/ui/misc'
import { WORK_PERMIT_NAV } from '../components/layout/nav'
import { useMe, useStore } from '../store/useStore'
import { isWaitingFor, nextSlot } from '../store/lifecycle'
import { fmtDateTime } from '../lib/time'

export default function Home() {
  const me = useMe()
  const isAdmin = useIsAdmin()
  const roleLabel = useRoleLabel()
  const permits = useStore((s) => s.permits)
  const qrCreate = useStore((s) => s.settings.features.qrCreate)
  const startCreate = useStartCreate()
  const waiting = useMemo(() => permits.filter((p) => isWaitingFor(p, me.id)).sort((a, b) => a.plannedStart - b.plannedStart), [permits, me.id])

  return (
    <div>
      <PageTitle>Welcome, {me.name}</PageTitle>
      <p className="-mt-3 mb-6 text-[0.9375rem] text-muted">{roleLabel}</p>
      <div className="mb-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {[...WORK_PERMIT_NAV, ...(isAdmin ? [{ to: '/setup', label: 'Setup', icon: Settings }] : [])].filter((n) => n.to !== '/work-permits/new' || me.canCreate).map((n) => {
          const Icon = n.icon
          return (
            <Link
              key={n.to}
              to={n.to}
              onClick={(e) => {
                if (n.to === '/work-permits/new' && qrCreate) {
                  e.preventDefault()
                  startCreate()
                }
              }}
              className="group flex items-center gap-4 rounded-2xl border border-line bg-white p-6 transition hover:border-input hover:shadow-md"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-lavender text-navy group-hover:bg-navy group-hover:text-white">
                <Icon size={22} />
              </span>
              <span className="text-[1.125rem] text-ink">{n.label}</span>
            </Link>
          )
        })}
      </div>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-5">
          <h2 className="text-[1.125rem] text-ink">Waiting for you ({waiting.length})</h2>
          <Link to="/my-work-area" className="wp-link text-[0.9375rem]">
            Open My Work Area
          </Link>
        </div>
        {waiting.length === 0 ? (
          <p className="px-6 pb-6 text-[0.9375rem] text-muted">Nothing is waiting for your action. Switch profile from the top-right menu to play another role.</p>
        ) : (
          <ul className="divide-y divide-line border-t border-line">
            {waiting.slice(0, 6).map((p) => (
              <li key={p.id}>
                <Link to={`/work-permits/${p.id}`} className="flex flex-wrap items-center gap-x-6 gap-y-1 px-6 py-3.5 hover:bg-page">
                  <span className="w-[6.875rem] font-semibold text-navy">#{p.reference}</span>
                  <StatusText status={p.status} className="w-[9.375rem] text-[0.9375rem]" />
                  <span className="min-w-[12.5rem] flex-1 text-[0.9375rem] text-ink">{p.title}</span>
                  <span className="text-[0.875rem] text-muted first-letter:uppercase">{nextSlot(p)?.todo}</span>
                  <span className="text-[0.8125rem] text-muted">Start {fmtDateTime(p.plannedStart)}</span>
                  <ChevronRight size={18} className="text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
