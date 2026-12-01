import { useMemo } from 'react'
import { useNavigate } from 'react-router'
import { ApprovalsTrigger } from './TopBar'
import { Dropdown } from '../ui/Dropdown'
import { StatusText } from '../ui/misc'
import { useStore } from '../../store/useStore'
import { isWaitingFor, nextSlot } from '../../store/lifecycle'

/** Bell with the number of permits waiting for the current profile, and a dropdown list of them. */
export function ApprovalsBell() {
  const permits = useStore((s) => s.permits)
  const profileId = useStore((s) => s.profileId)
  const navigate = useNavigate()
  const unread = useStore((s) => s.notifications.filter((n) => n.to === profileId && !n.read).length)
  const waiting = useMemo(
    () => permits.filter((p) => isWaitingFor(p, profileId)).sort((a, b) => a.plannedStart - b.plannedStart),
    [permits, profileId],
  )

  return (
    <Dropdown panelClassName="w-[min(400px,calc(100vw-24px))] max-h-[70vh] overflow-y-auto" trigger={(_o, toggle) => <ApprovalsTrigger count={waiting.length} onClick={toggle} />}>
      {(close) => (
        <div>
          <div className="border-b border-line px-4 py-3 text-[0.9375rem] font-semibold text-ink">
            Waiting for your action <span className="font-normal text-muted">({waiting.length})</span>
          </div>
          {waiting.length === 0 && <div className="px-4 py-8 text-center text-[0.875rem] text-muted">Nothing is waiting for you.</div>}
          {waiting.map((p) => (
            <button
              key={p.id}
              onClick={() => {
                close()
                navigate(`/work-permits/${p.id}`)
              }}
              className="block w-full border-b border-line px-4 py-3 text-left last:border-b-0 hover:bg-lavender"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-[0.9375rem] font-semibold text-navy">#{p.reference}</span>
                <StatusText status={p.status} className="text-[0.8125rem] font-semibold" />
              </div>
              <div className="mt-0.5 truncate text-[0.875rem] text-ink">{p.title}</div>
              <div className="mt-0.5 text-[0.75rem] text-muted">To do: {nextSlot(p)?.todo}</div>
            </button>
          ))}
          <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 text-[0.875rem]">
            <button
              type="button"
              className="wp-link"
              onClick={() => {
                close()
                navigate('/my-work-area')
              }}
            >
              Open My Work Area
            </button>
            <button
              type="button"
              className="wp-link"
              onClick={() => {
                close()
                navigate('/my-work-area#notifications')
                setTimeout(() => document.getElementById('notifications')?.scrollIntoView({ behavior: 'smooth' }), 100)
              }}
            >
              Notifications{unread ? ` (${unread} unread)` : ''}
            </button>
          </div>
        </div>
      )}
    </Dropdown>
  )
}
