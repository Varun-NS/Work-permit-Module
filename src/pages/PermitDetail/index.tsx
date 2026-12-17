import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router'
import { ArrowLeft, ArrowRight, CalendarPlus, CircleX, Clock, Mail, MapPin, Pencil, Printer, TriangleAlert } from 'lucide-react'
import type { WorkPermit } from '../../types'
import { Card } from '../../components/ui/Card'
import { Breadcrumb, EmptyState, StatusBadge, Tooltip } from '../../components/ui/misc'
import { SubTabs } from '../../components/ui/Tabs'
import { useStore } from '../../store/useStore'
import { useLookups } from '../../store/lookups'
import { availableActions, canAutoExpire, isEndingSoon, isOverdue, nextSlot, actorFor, SLOT_LABEL, type ActionKey } from '../../store/lifecycle'
import { PROFILE_BY_ID } from '../../data/profiles'
import { fmtDateTime, fmtDuration } from '../../lib/time'
import { now } from '../../lib/clock'
import { useNow } from '../../lib/useNow'
import { ActionsMenu } from './ActionsMenu'
import { OverviewTab } from './tabs/OverviewTab'
import { ChecklistTab } from './tabs/ChecklistTab'
import { SparePartsTab } from './tabs/SparePartsTab'
import { AttachmentsTab } from './tabs/AttachmentsTab'
import { StatusLogsTab } from './tabs/StatusLogsTab'
import { ActionModal } from './modals/ActionModal'
import { ChecklistModal } from './modals/ChecklistModal'
import { WorkChecklistModal } from './modals/WorkChecklistModal'
import { ExtendModal } from './modals/ExtendModal'
import { ExtensionDecisionModal } from './modals/ExtensionDecisionModal'
import { CloseModal } from './modals/CloseModal'

const TABS = [
  { key: 'overview', label: 'Work Permit Overview' },
  { key: 'readiness', label: 'Preparedness Checklist' },
  { key: 'work', label: 'Work Checklist' },
  { key: 'spares', label: 'Spare Parts' },
  { key: 'attachments', label: 'Attachments' },
  { key: 'logs', label: 'Status Logs' },
]

function Banner({ tone, icon, children }: { tone: 'red' | 'amber' | 'orange' | 'grey'; icon: ReactNode; children: ReactNode }) {
  const cls = {
    red: 'border-[#f5c2c2] bg-[#fdecec] text-[#9B1C1C]',
    amber: 'border-[#f3d18a] bg-[#FFF8E6] text-[#6b4d00]',
    orange: 'border-[#ffd8b0] bg-[#FFF3E0] text-[#9a4a00]',
    grey: 'border-line bg-white text-[#444]',
  }[tone]
  return (
    <div role="status" className={`mb-4 flex items-start gap-3 rounded-xl border px-5 py-3.5 text-[0.9375rem] ${cls}`}>
      <span className="mt-0.5 shrink-0">{icon}</span>
      <div>{children}</div>
    </div>
  )
}

/** Status / time notices above the header card. */
function Notices({ p }: { p: WorkPermit }) {
  const settings = useStore((s) => s.settings)
  const t = useNow()
  const last = (pred: (a: string) => boolean) => [...p.statusLog].reverse().find((l) => pred(l.action))
  const out: ReactNode[] = []
  if (p.status === 'Requested' && p.sentBack) {
    const l = last((a) => a.startsWith('Sent back'))
    out.push(
      <Banner key="sb" tone="amber" icon={<TriangleAlert size={18} />}>
        <strong>Sent back by {l?.byName}:</strong> {l?.comment} The requester must edit and resubmit.
      </Banner>,
    )
  }
  if (p.status === 'Suspended') {
    const l = last((a) => a === 'Suspended')
    out.push(
      <Banner key="su" tone="orange" icon={<TriangleAlert size={18} />}>
        <strong>Work suspended by {l?.byName}</strong> ({fmtDateTime(l?.at)}): {l?.comment} Work must not continue until the issuer resumes the permit.
      </Banner>,
    )
  }
  if (['Rejected', 'Cancelled', 'Expired'].includes(p.status)) {
    const l = p.statusLog[p.statusLog.length - 1]
    out.push(
      <Banner key="end" tone="grey" icon={<CircleX size={18} />}>
        <strong>
          {p.status} by {l.byName}
        </strong>{' '}
        on {fmtDateTime(l.at)}
        {l.comment ? `: ${l.comment}` : '.'}
      </Banner>,
    )
  }
  if (p.extensionRequest) {
    const r = p.extensionRequest
    const who = PROFILE_BY_ID[actorFor(p, r.approverSlot)]
    out.push(
      <Banner key="xr" tone="amber" icon={<CalendarPlus size={18} />}>
        <strong>Extension requested by {r.byName}</strong> ({fmtDateTime(r.at)}): new window {fmtDateTime(r.newStart)} to {fmtDateTime(r.newEnd)}. Reason: {r.reason} Waiting for{' '}
        {who.name} ({SLOT_LABEL[r.approverSlot]}) to approve or reject. The current planned window stays until then.
      </Banner>,
    )
  }
  if (isOverdue(p, t))
    out.push(
      <Banner key="od" tone="red" icon={<Clock size={18} />}>
        <strong>Overdue by {fmtDuration(t - p.plannedEnd)}.</strong> Planned end was {fmtDateTime(p.plannedEnd)}. Work in progress is not expired automatically:{' '}
        {p.status === 'Suspended'
          ? 'resume the permit first, then extend it or submit the work checklist.'
          : `${settings.features.extensionApproval ? 'request an extension' : 'extend the permit'} or submit the work checklist.`}
      </Banner>,
    )
  else if (isEndingSoon(p, t, settings))
    out.push(
      <Banner key="es" tone="amber" icon={<Clock size={18} />}>
        <strong>Ends in {fmtDuration(p.plannedEnd - t)}</strong> (planned end {fmtDateTime(p.plannedEnd)}).
        {p.status === 'Work In Progress'
          ? settings.features.extensionApproval
            ? ' Request an extension if more time is needed.'
            : ' Extend the permit if more time is needed.'
          : settings.features.autoExpiry && canAutoExpire(p)
            ? ' The permit expires automatically when the planned end passes.'
            : ''}
      </Banner>,
    )
  return <>{out}</>
}

function Block({ label, children, aside }: { label: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex min-w-0 items-start justify-between gap-3 border-line px-5 py-4 sm:border-r last:border-r-0">
      <div className="min-w-0">
        <div className="mb-1.5 text-[0.75rem] font-semibold uppercase tracking-wide text-[#555]">{label}</div>
        {children}
      </div>
      {aside && <div className="shrink-0 text-[#b5b6cf]">{aside}</div>}
    </div>
  )
}

export default function PermitDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const permits = useStore((s) => s.permits)
  const profileId = useStore((s) => s.profileId)
  const settings = useStore((s) => s.settings)
  const L = useLookups()
  const [tab, setTab] = useState('overview')
  const [modal, setModal] = useState<ActionKey | null>(null)
  // Browser Back / Forward to another permit must not carry an open action pop-up over to it.
  useEffect(() => setModal(null), [id])

  const ordered = useMemo(() => [...permits].sort((a, b) => b.reference.localeCompare(a.reference)), [permits])
  const idx = ordered.findIndex((p) => p.id === id)
  const p = ordered[idx]

  if (!p)
    return (
      <Card>
        <EmptyState title="Permit not found">
          It may have been removed by a demo data reset.{' '}
          <button className="wp-link" onClick={() => navigate('/work-permits')}>
            Back to the list
          </button>
        </EmptyState>
      </Card>
    )

  // Tabs appear only once they have something to show (e.g. the work checklist after it is submitted).
  const hasContent: Record<string, boolean> = {
    overview: true,
    readiness: !!p.readiness,
    work: !!p.work,
    spares: p.spareParts.length > 0,
    attachments: p.attachments.length > 0,
    logs: true,
  }
  const visibleTabs = TABS.filter((t) => hasContent[t.key])
  const activeTab = hasContent[tab] ? tab : 'overview'

  const prev = ordered[idx - 1]
  const next = ordered[idx + 1]
  const requester = PROFILE_BY_ID[p.requesterId]
  const canEdit = availableActions(p, profileId, { now: now(), settings }).some((a) => a.def.key === 'edit')
  const ns = nextSlot(p)
  const nextPerson = ns ? PROFILE_BY_ID[actorFor(p, ns.slot)] : undefined

  const onAction = (key: ActionKey) => (key === 'edit' ? navigate(`/work-permits/${p.id}/edit`) : setModal(key))
  const close = () => setModal(null)
  const navBtn = 'flex h-9 w-9 items-center justify-center rounded-full text-ink hover:bg-white disabled:text-[#c4c4cc] disabled:hover:bg-transparent'

  return (
    <div>
      <Breadcrumb items={[{ label: 'Work Permit', to: '/work-permits' }, { label: p.reference }]} />
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <h1 className="min-w-0 text-[1.1875rem] font-semibold text-ink sm:text-[1.3125rem]">
          Work Permit - {p.title} ({p.reference})
        </h1>
        <div className="flex items-center gap-2">
          <Tooltip text={canEdit ? undefined : p.status === 'Requested' ? `Only ${requester.name} (requester) can edit.` : 'Editing is possible only while Requested.'}>
            <button
              type="button"
              disabled={!canEdit}
              onClick={() => navigate(`/work-permits/${p.id}/edit`)}
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#c9c9d4] px-3 text-[0.8125rem] text-ink hover:bg-white disabled:text-[#b3b3bd]"
            >
              <Pencil size={13} /> Edit
            </button>
          </Tooltip>
          <button
            type="button"
            onClick={() => window.open(`/work-permits/${p.id}/print`, '_blank', 'noopener')}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#c9c9d4] px-3 text-[0.8125rem] text-ink hover:bg-white"
          >
            <Printer size={13} /> Print PDF
          </button>
          <button
            type="button"
            onClick={() => navigate('/work-permits')}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#c9c9d4] px-3 text-[0.8125rem] text-ink hover:bg-white"
          >
            <CircleX size={13} /> Close
          </button>
          <button type="button" aria-label="Previous permit" title={prev ? `Previous: ${prev.reference}` : undefined} disabled={!prev} onClick={() => navigate(`/work-permits/${prev.id}`)} className={navBtn}>
            <ArrowLeft size={22} />
          </button>
          <button type="button" aria-label="Next permit" title={next ? `Next: ${next.reference}` : undefined} disabled={!next} onClick={() => navigate(`/work-permits/${next.id}`)} className={navBtn}>
            <ArrowRight size={22} />
          </button>
        </div>
      </div>

      <Notices p={p} />

      <Card className="mb-6 overflow-visible">
        <div className="grid divide-y divide-line rounded-2xl bg-[#F7F8FC] sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4">
          <Block label="Requestor" aside={<Mail size={26} strokeWidth={1.4} />}>
            <div className="text-[1rem] font-semibold text-ink">{requester.name}</div>
            <div className="truncate text-[0.8125rem] text-muted" title={requester.email}>
              {requester.email}
            </div>
            <div className="text-[0.8125rem] text-muted">{p.assetType}</div>
          </Block>
          <Block label={p.assetType === 'Equipment' ? 'Asset' : 'Location'} aside={<MapPin size={26} strokeWidth={1.4} />}>
            <div className="text-[1rem] font-semibold text-ink">{L.assetOrSpace(p)}</div>
            <div className="text-[0.8125rem] text-muted">{L.workLocation(p.locationId)}</div>
          </Block>
          <Block label="Status">
            <StatusBadge status={p.status} />
            {p.sentBack && <span className="ml-2 text-[0.75rem] font-semibold text-[#C77700]">Sent back</span>}
            <div className="mt-1.5 text-[0.8125rem] text-muted">
              {ns && nextPerson ? (
                <>
                  Next: <span className="text-ink">{nextPerson.name}</span> ({SLOT_LABEL[ns.slot]}) to {ns.todo}
                </>
              ) : (
                'No further actions'
              )}
            </div>
          </Block>
          <Block label="Actions">
            <ActionsMenu permit={p} onAction={onAction} />
          </Block>
        </div>
      </Card>

      <Card className="p-5 sm:p-6">
        <SubTabs tabs={visibleTabs} active={activeTab} onChange={setTab} />
        {activeTab === 'overview' && <OverviewTab permit={p} />}
        {activeTab === 'readiness' && <ChecklistTab permit={p} kind="readiness" />}
        {activeTab === 'work' && <ChecklistTab permit={p} kind="work" />}
        {activeTab === 'spares' && <SparePartsTab permit={p} />}
        {activeTab === 'attachments' && <AttachmentsTab permit={p} />}
        {activeTab === 'logs' && <StatusLogsTab permit={p} />}
      </Card>

      {modal && ['approve', 'reject', 'sendBack', 'issue', 'issuerSendBack', 'validate', 'validatorSendBack', 'startWork', 'reopen', 'suspend', 'cancel', 'withdrawExtension'].includes(modal) && (
        <ActionModal permit={p} actionKey={modal} onClose={close} />
      )}
      {modal === 'prepare' && <ChecklistModal permit={p} mode="prepare" onClose={close} />}
      {modal === 'resume' && <ChecklistModal permit={p} mode="resume" onClose={close} />}
      {modal === 'submitWork' && <WorkChecklistModal permit={p} onClose={close} />}
      {(modal === 'extend' || modal === 'requestExtension') && <ExtendModal permit={p} request={modal === 'requestExtension'} onClose={close} />}
      {(modal === 'approveExtension' || modal === 'rejectExtension') && <ExtensionDecisionModal permit={p} actionKey={modal} onClose={close} />}
      {modal === 'close' && <CloseModal permit={p} onClose={close} />}
    </div>
  )
}
