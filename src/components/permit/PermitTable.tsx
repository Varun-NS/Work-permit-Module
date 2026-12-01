import { useNavigate } from 'react-router'
import type { WorkPermit } from '../../types'
import { DataTable, type Column } from '../ui/DataTable'
import { LabelLine } from '../ui/Field'
import { StatusText } from '../ui/misc'
import { useLookups } from '../../store/lookups'
import { useStore } from '../../store/useStore'
import { isEndingSoon, isOverdue } from '../../store/lifecycle'
import { fmtDateTime, fmtDuration } from '../../lib/time'
import { useNow } from '../../lib/useNow'
import { PROFILE_BY_ID } from '../../data/profiles'

/** Small inline tag for time warnings (Overdue / Ends in N min). */
export function TimeTag({ p }: { p: WorkPermit }) {
  const settings = useStore((s) => s.settings)
  const t = useNow()
  if (isOverdue(p, t))
    return <span className="mt-1 inline-block whitespace-nowrap rounded bg-[#fdecec] px-2 py-0.5 text-[0.75rem] font-semibold text-[#B71C1C]">Overdue {fmtDuration(t - p.plannedEnd)}</span>
  if (isEndingSoon(p, t, settings))
    return <span className="mt-1 inline-block whitespace-nowrap rounded bg-[#FFF3E0] px-2 py-0.5 text-[0.75rem] font-semibold text-[#E65100]">Ends in {fmtDuration(p.plannedEnd - t)}</span>
  return null
}

/** Permit list table in the SoCampus Helpdesk style (multi-line "Label: value" cells). */
export function PermitTable({ rows, startIndex = 0, empty, extra = [] }: { rows: WorkPermit[]; startIndex?: number; empty?: string; extra?: Column<WorkPermit>[] }) {
  const L = useLookups()
  const navigate = useNavigate()

  const columns: Column<WorkPermit>[] = [
    {
      key: 'permit',
      header: 'Permit',
      minWidth: 150,
      render: (p) => (
        <div className="leading-[1.75]">
          <div className="whitespace-nowrap text-[1.0625rem] text-ink">#{p.reference}</div>
          <StatusText status={p.status} className="whitespace-nowrap text-[1.0625rem]" />
          {p.sentBack && <div className="text-[0.75rem] font-semibold text-[#C77700]">Sent back</div>}
          <div>
            <TimeTag p={p} />
          </div>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Permit Type',
      minWidth: 128,
      render: (p) => (
        <div className="leading-[1.75]">
          <div>{L.permitType(p.permitTypeId)?.name ?? '-'}</div>
          <div className={p.typeOfRequest === 'Emergency' ? 'font-semibold text-[#C62828]' : 'text-muted'}>{p.typeOfRequest}</div>
        </div>
      ),
    },
    {
      key: 'work',
      header: 'Work Details',
      minWidth: 260,
      render: (p) => (
        <div>
          <div className="mb-0.5 font-semibold leading-snug text-ink">{p.title}</div>
          <LabelLine label="Type of Work" value={L.typeOfWork(p.typeOfWorkId)?.name} />
          <div className="line-clamp-2 leading-[1.75]" title={p.description}>
            <span className="font-semibold">Description</span>: {p.description}
          </div>
          <LabelLine label="Vendor" value={L.vendor(p.vendorId)?.name} />
        </div>
      ),
    },
    {
      key: 'asset',
      header: 'Asset | Location Details',
      minWidth: 215,
      render: (p) => {
        const loc = L.location(p.locationId)
        return (
          <div>
            <LabelLine label="Asset" value={p.assetType === 'Equipment' ? L.asset(p.assetId)?.name : 'NA (Space)'} />
            <LabelLine label="Building" value={loc?.building} />
            <LabelLine label="Floor" value={loc?.floor} />
            <LabelLine label="Location" value={loc?.location} />
          </div>
        )
      },
    },
    {
      key: 'window',
      header: 'Planned Window',
      minWidth: 190,
      render: (p) => (
        <div>
          <LabelLine label="Start" value={fmtDateTime(p.plannedStart)} />
          <LabelLine label="End" value={fmtDateTime(p.plannedEnd)} />
          {p.extensions.length > 0 && <div className="text-[0.8125rem] text-muted">Extended ×{p.extensions.length}</div>}
        </div>
      ),
    },
    { key: 'site', header: 'Site', minWidth: 175, render: () => <div className="leading-[1.75]">{L.siteLabel}</div> },
    {
      key: 'req',
      header: 'Requestor',
      minWidth: 125,
      render: (p) => (
        <div className="leading-[1.75]">
          <div>{PROFILE_BY_ID[p.requesterId]?.name}</div>
          <div className="text-[0.8125rem] text-muted">{PROFILE_BY_ID[p.requesterId]?.employeeId}</div>
        </div>
      ),
    },
  ]

  return <DataTable columns={[...columns.slice(0, 1), ...extra, ...columns.slice(1)]} rows={rows} rowKey={(p) => p.id} startIndex={startIndex} onRowClick={(p) => navigate(`/work-permits/${p.id}`)} empty={empty} />
}
