import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { BellRing, Clock, Inbox, Mail, TriangleAlert, ClipboardList, CircleAlert } from 'lucide-react'
import type { AppNotification } from '../types'
import { Card, CardHeader, PageTitle } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/misc'
import { Pagination, usePagination } from '../components/ui/Pagination'
import { PermitTable } from '../components/permit/PermitTable'
import { toast } from '../components/ui/Toast'
import { useMe, useStore } from '../store/useStore'
import { useRoleLabel } from '../store/access'
import { isWaitingFor, nextSlot } from '../store/lifecycle'
import { fmtDateTime } from '../lib/time'

function PermitsCard({ title, rows, empty, withTodo }: { title: string; rows: Parameters<typeof PermitTable>[0]['rows']; empty: string; withTodo?: boolean }) {
  const { pageRows, startIndex, props } = usePagination(rows, 10)
  return (
    <Card className="mb-8">
      <CardHeader title={`${title} (${rows.length})`} />
      <PermitTable
        rows={pageRows}
        startIndex={startIndex}
        empty={empty}
        extra={
          withTodo
            ? [
                {
                  key: 'todo',
                  header: 'Your Action',
                  minWidth: 170,
                  render: (p) => <span className="inline-block font-semibold text-navy first-letter:uppercase">{nextSlot(p)?.todo}</span>,
                },
              ]
            : []
        }
      />
      {rows.length > 10 && <Pagination {...props} />}
    </Card>
  )
}

const KIND_ICON: Record<NonNullable<AppNotification['kind']>, { icon: typeof Mail; cls: string; label: string }> = {
  email: { icon: Mail, cls: 'bg-lavender text-navy', label: 'Email' },
  reminder: { icon: BellRing, cls: 'bg-[#FFF3E0] text-[#E65100]', label: 'Reminder' },
  expiry: { icon: TriangleAlert, cls: 'bg-[#fdecec] text-[#B71C1C]', label: 'Expiry' },
  afterHours: { icon: Clock, cls: 'bg-[#FFF3E0] text-[#BF360C]', label: 'After hours' },
}

function NotificationsCard() {
  const me = useMe()
  const all = useStore((s) => s.notifications)
  const markAll = useStore((s) => s.markNotificationsRead)
  const markOne = useStore((s) => s.markNotificationRead)
  const navigate = useNavigate()
  const [onlyUnread, setOnlyUnread] = useState(false)
  const mine = useMemo(() => all.filter((n) => n.to === me.id).sort((a, b) => b.at - a.at), [all, me.id])
  const unread = mine.filter((n) => !n.read).length
  const rows = onlyUnread ? mine.filter((n) => !n.read) : mine
  const { pageRows, props } = usePagination(rows, 10)

  return (
    <Card>
      <div id="notifications" className="scroll-mt-28" />
      <CardHeader
        title={`Notifications (${unread} unread)`}
        right={
          <>
            <label className="inline-flex items-center gap-2 text-[0.875rem] text-ink">
              <input type="checkbox" className="h-4 w-4 accent-navy" checked={onlyUnread} onChange={(e) => setOnlyUnread(e.target.checked)} /> Unread only
            </label>
            <Button
              variant="secondary"
              size="sm"
              disabled={unread === 0}
              onClick={() => {
                markAll(me.id)
                toast.success('All notifications marked as read')
              }}
            >
              Mark all as read
            </Button>
          </>
        }
      />
      <p className="-mt-3 px-6 pb-3 text-[0.8125rem] text-muted">Simulated emails and reminders sent to {me.name}. No real email is sent in this demo.</p>
      {rows.length === 0 ? (
        <EmptyState icon={<Inbox size={34} />} title={onlyUnread ? 'No unread notifications' : 'No notifications yet'}>
          Emails appear here when other people act on permits that involve you.
        </EmptyState>
      ) : (
        <ul className="divide-y divide-line border-t border-line">
          {pageRows.map((n) => {
            const k = KIND_ICON[n.kind ?? 'email']
            const Icon = k.icon
            return (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => {
                    markOne(n.id)
                    navigate(`/work-permits/${n.permitId}`)
                  }}
                  className={`flex w-full items-start gap-4 px-6 py-4 text-left hover:bg-page ${n.read ? '' : 'bg-[#F7F7FD]'}`}
                >
                  <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${k.cls}`}>
                    <Icon size={17} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2 text-[0.8125rem] text-muted">
                      <span className="font-semibold text-navy">#{n.reference}</span> · {k.label} · {fmtDateTime(n.at)}
                    </span>
                    <span className={`mt-1 block text-[0.9375rem] ${n.read ? 'text-[#444]' : 'font-semibold text-ink'}`}>{n.message}</span>
                  </span>
                  {!n.read && <span className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-logo-red" aria-label="Unread" />}
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {rows.length > 10 && <Pagination {...props} />}
    </Card>
  )
}

export default function MyWorkArea() {
  const me = useMe()
  const roleLabel = useRoleLabel()
  const permits = useStore((s) => s.permits)
  const notifications = useStore((s) => s.notifications)
  const sortByRef = <T extends { reference: string }>(l: T[]) => [...l].sort((a, b) => b.reference.localeCompare(a.reference))
  const waiting = useMemo(() => [...permits.filter((p) => isWaitingFor(p, me.id))].sort((a, b) => a.plannedStart - b.plannedStart), [permits, me.id])
  const raised = useMemo(() => sortByRef(permits.filter((p) => p.requesterId === me.id)), [permits, me.id])
  const unread = notifications.filter((n) => n.to === me.id && !n.read).length

  const stats = [
    { label: 'Waiting for my action', value: waiting.length, icon: ClipboardList, href: '#waiting' },
    { label: 'Raised by me', value: raised.length, icon: CircleAlert, href: '#raised' },
    { label: 'Unread notifications', value: unread, icon: BellRing, href: '#notifications' },
  ]

  return (
    <div>
      <PageTitle>My Work Area</PageTitle>
      <p className="-mt-3 mb-6 text-[0.9375rem] text-muted">
        {me.name} · {roleLabel}
      </p>
      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        {stats.map((s) => {
          const Icon = s.icon
          return (
            <a key={s.label} href={s.href} className="flex items-center gap-4 rounded-xl border border-line bg-white px-5 py-4 hover:border-input hover:shadow-md">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-lavender text-navy">
                <Icon size={20} />
              </span>
              <span>
                <span className="block text-[1.75rem] font-semibold leading-none tabular-nums text-navy">{s.value}</span>
                <span className="text-[0.875rem] text-ink">{s.label}</span>
              </span>
            </a>
          )
        })}
      </div>
      <div id="waiting" className="scroll-mt-28" />
      <PermitsCard title="Waiting for my action" rows={waiting} empty="Nothing is waiting for you right now." withTodo />
      <div id="raised" className="scroll-mt-28" />
      <PermitsCard
        title="Raised by me"
        rows={raised}
        empty={me.canCreate ? 'You have not raised any permits yet.' : `${me.shortRole}s do not raise permits in this demo; permits are raised by the FM Supervisor.`}
      />
      <NotificationsCard />
    </div>
  )
}
