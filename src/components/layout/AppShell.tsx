import { HelpdeskTicketHost } from '../permit/HelpdeskTicket'
import { useEffect, useState } from 'react'
import { Outlet } from 'react-router'
import { CalendarClock, LoaderCircle } from 'lucide-react'
import { TopBar } from './TopBar'
import { SideRail } from './SideRail'
import { Drawer } from './Drawer'
import { ApprovalsBell } from './ApprovalsBell'
import { AboutDemoModal } from './AboutDemoModal'
import { ToastHost, toast } from '../ui/Toast'
import { SuccessHost } from '../ui/SuccessDialog'
import { CreatePermitHost } from '../permit/QrScan'
import { ConfirmModal } from '../ui/ConfirmModal'
import { Button } from '../ui/Button'
import { useStore } from '../../store/useStore'
import { now, clockOffsetMinutes, resetClock } from '../../lib/clock'
import { dayKey, fmtDate, fmtDuration, fmtTime } from '../../lib/time'

/** First-load seeding runs once per page load, even if the effect runs twice (React StrictMode). */
let bootSeed: Promise<void> | null = null

/** Seeds sample data on first load and shows a loading screen meanwhile. */
function useBoot() {
  const seededOn = useStore((s) => s.seededOn)
  const resetDemo = useStore((s) => s.resetDemo)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (seededOn) return
    bootSeed ??= resetDemo()
    bootSeed.catch((e) => setError(String(e)))
  }, [seededOn, resetDemo])
  return { ready: !!seededOn, error }
}

/** Expiry check and ending-soon / overdue reminders on load and every minute. */
function useExpiryTimer(ready: boolean) {
  const runExpiryCheck = useStore((s) => s.runExpiryCheck)
  const runReminderCheck = useStore((s) => s.runReminderCheck)
  const runAfterHoursCheck = useStore((s) => s.runAfterHoursCheck)
  useEffect(() => {
    if (!ready) return
    const tick = () => {
      for (const { permit: p, overdue } of runReminderCheck())
        toast.warning(
          overdue
            ? `${p.reference} is overdue: planned end has passed. Extend the permit or submit the work checklist.`
            : `${p.reference} ends at ${fmtTime(p.plannedEnd)} (in ${fmtDuration(p.plannedEnd - now())}). Reminder sent to the requester.`,
        )
      const expired = runExpiryCheck()
      if (expired.length === 1) toast.warning(`${expired[0].reference} expired: planned end passed without an extension.`)
      else if (expired.length > 1)
        toast.warning(`${expired.length} permits expired (planned end passed without an extension): ${expired.map((p) => p.reference).join(', ')}`)
      // after expiry, so permits that just expired are not reported as open after hours
      const late = runAfterHoursCheck()
      const end = useStore.getState().settings.workHours.end
      if (late.length === 1) {
        const { permit: p, recipients } = late[0]
        toast.error(`Site work hours ended at ${end} and ${p.reference} is still ${p.status}. Alert sent to ${recipients.map((r) => r.name).join(', ') || 'nobody'}.`)
      } else if (late.length > 1) {
        const names = [...new Set(late.flatMap((x) => x.recipients.map((r) => r.name)))]
        toast.error(`Site work hours ended at ${end} and ${late.length} permits are still open: ${late.map((x) => x.permit.reference).join(', ')}. Alert sent to ${names.join(', ') || 'nobody'}.`)
      }
    }
    tick()
    const id = window.setInterval(tick, 60_000)
    return () => window.clearInterval(id)
  }, [ready, runExpiryCheck, runReminderCheck, runAfterHoursCheck])
}

export function AppShell() {
  const { ready, error } = useBoot()
  useExpiryTimer(ready)
  const seededOn = useStore((s) => s.seededOn)
  const resetDemo = useStore((s) => s.resetDemo)
  const [drawer, setDrawer] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [about, setAbout] = useState(false)
  const [staleDismissed, setStaleDismissed] = useState(false)

  useEffect(() => {
    const onErr = () => toast.error('Browser storage is full. Remove large attachments or reset the demo data.')
    window.addEventListener('wp-storage-error', onErr)
    return () => window.removeEventListener('wp-storage-error', onErr)
  }, [])

  const doReset = async () => {
    setResetting(true)
    try {
      await resetDemo()
      toast.success('Demo data restored. Sample permits are dated relative to now.')
      setConfirmReset(false)
    } catch (e) {
      toast.error('Could not reset demo data: ' + String(e))
    } finally {
      setResetting(false)
    }
  }

  const stale = ready && seededOn !== dayKey(now()) && !staleDismissed
  const offset = clockOffsetMinutes()

  return (
    <div className="flex min-h-full flex-col">
      <TopBar onMenu={() => setDrawer((d) => !d)} onReset={() => setConfirmReset(true)} onAbout={() => setAbout(true)} approvals={ready ? <ApprovalsBell /> : null} />
      <SideRail />
      <Drawer open={drawer} onClose={() => setDrawer(false)} />
      <main className="flex-1 pt-header md:pl-rail">
        {offset !== 0 && (
          <div className="no-print flex flex-wrap items-center justify-center gap-3 bg-[#EDE7F6] px-4 py-2 text-[0.875rem] text-[#4527A0]">
            Demo clock shifted by {offset > 0 ? '+' : ''}
            {offset} min.
            <button
              className="underline"
              onClick={() => {
                resetClock()
                window.location.href = window.location.pathname
              }}
            >
              Back to real time
            </button>
          </div>
        )}
        {stale && (
          <div className="no-print flex flex-wrap items-center justify-center gap-3 border-b border-[#f3d18a] bg-[#FFF8E6] px-4 py-2.5 text-[0.875rem] text-[#6b4d00]">
            <CalendarClock size={18} />
            Sample data was generated for {fmtDate(new Date(seededOn + 'T12:00:00+05:30').getTime())}. Refresh it so the sample dates line up with today.
            <Button size="sm" onClick={() => setConfirmReset(true)}>
              Refresh demo data
            </Button>
            <button className="underline" onClick={() => setStaleDismissed(true)}>
              Dismiss
            </button>
          </div>
        )}
        <div className="mx-auto max-w-[115rem] px-4 py-7 sm:px-6">
          {error ? (
            <div className="rounded-2xl border border-[#f5c2c2] bg-white p-8 text-[#C62828]">Could not prepare the demo data: {error}</div>
          ) : ready ? (
            <Outlet />
          ) : (
            <div className="flex items-center justify-center gap-3 py-32 text-[1rem] text-muted">
              <LoaderCircle className="animate-spin text-navy" /> Preparing demo data…
            </div>
          )}
        </div>
      </main>
      <footer className="no-print px-4 pb-5 pt-2 text-center text-[0.75rem] text-muted md:pl-rail">
        SoCampus Work Permit — clickable prototype on sample data. Approvals in this demo are not real safety authorisations.
      </footer>
      <ToastHost />
      <SuccessHost />
      <HelpdeskTicketHost />
      {ready && <CreatePermitHost />}
      <AboutDemoModal open={about} onClose={() => setAbout(false)} />
      <ConfirmModal
        open={confirmReset}
        title="Reset demo data"
        message={
          <>
            This deletes every change made in this browser (permits, setup changes, uploaded files) and creates fresh sample permits dated relative to now.
            Your current profile and saved filters are kept.
            {resetting && (
              <span className="mt-3 flex items-center gap-2 text-navy">
                <LoaderCircle size={16} className="animate-spin" /> Resetting…
              </span>
            )}
          </>
        }
        confirmLabel={resetting ? 'Resetting…' : 'Reset'}
        danger
        busy={resetting}
        onClose={() => !resetting && setConfirmReset(false)}
        onConfirm={() => !resetting && doReset()}
      />
    </div>
  )
}
