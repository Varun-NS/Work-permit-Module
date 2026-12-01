import { useEffect, useMemo, useState } from 'react'
import { useStartCreate } from '../components/permit/QrScan'
import { useSearchParams } from 'react-router'
import { ListFilter, Plus, X } from 'lucide-react'
import type { PermitFilter } from '../types'
import { Button } from '../components/ui/Button'
import { Card, CardHeader, PageTitle } from '../components/ui/Card'
import { Pagination, usePagination } from '../components/ui/Pagination'
import { Tooltip } from '../components/ui/misc'
import { toast } from '../components/ui/Toast'
import { PermitTable } from '../components/permit/PermitTable'
import { FilterCard } from '../components/permit/FilterCard'
import { useMe, useStore } from '../store/useStore'
import { useLookups, type Lookups } from '../store/lookups'
import { activeFilterCount, applyFilter, emptyFilter, filterToParams, paramsToFilter } from '../store/filters'
import { expiringToday, permitsCsv } from '../store/reports'
import { downloadCsv } from '../lib/csv'
import { fmtDate, fromInputDate } from '../lib/time'
import { now } from '../lib/clock'
import { PROFILE_BY_ID } from '../data/profiles'

/** Human labels for the active-filter chips. */
function chipLabels(f: PermitFilter, L: Lookups): { key: keyof PermitFilter; label: string }[] {
  const out: { key: keyof PermitFilter; label: string }[] = []
  const add = (key: keyof PermitFilter, name: string, v?: string) => v && out.push({ key, label: `${name}: ${v}` })
  const dateName = f.dateWise === 'createdOn' ? 'Created' : 'Planned start'
  add('site', 'Site', f.site && L.siteLabel)
  add('permitTypeId', 'Permit Type', L.permitType(f.permitTypeId)?.name)
  add('typeOfWorkId', 'Type of Work', L.typeOfWork(f.typeOfWorkId)?.name)
  add('typeOfRequest', 'Request', f.typeOfRequest)
  add('status', 'Status', f.status)
  add('permitId', 'Permit Id', f.permitId.trim())
  add('vendorId', 'Vendor', L.vendor(f.vendorId)?.name)
  add('from', `${dateName} from`, f.from && fmtDate(fromInputDate(f.from)))
  add('to', `${dateName} to`, f.to && fmtDate(fromInputDate(f.to)))
  add('requesterId', 'Requestor', f.requesterId && PROFILE_BY_ID[f.requesterId as keyof typeof PROFILE_BY_ID]?.name)
  add('assetId', 'Asset', L.asset(f.assetId)?.name)
  return out
}

export default function WorkPermitList() {
  const permits = useStore((s) => s.permits)
  const me = useMe()
  const L = useLookups()
  const startCreate = useStartCreate()
  const [params, setParams] = useSearchParams()

  // Applied filter lives in the URL; the card edits a draft copy until Search.
  const applied = useMemo(() => paramsToFilter(params), [params])
  const [draft, setDraft] = useState<PermitFilter>(applied)
  const [showFilter, setShowFilter] = useState(false)
  useEffect(() => setDraft(applied), [applied])

  const rows = useMemo(() => applyFilter(permits, applied).sort((a, b) => b.reference.localeCompare(a.reference)), [permits, applied])
  const { pageRows, startIndex, props, reset } = usePagination(rows)
  const activeCount = activeFilterCount(applied)
  const chips = chipLabels(applied, L)

  const search = (f: PermitFilter) => {
    setParams(filterToParams(f))
    reset()
  }
  const removeChip = (key: keyof PermitFilter) => search({ ...applied, [key]: emptyFilter()[key] })

  const stamp = fmtDate(now())
  const downloadReport = () => {
    if (rows.length === 0) return toast.warning('No permits match the current filter; nothing to download.')
    downloadCsv(`Work_Permit_Report_${stamp}.csv`, permitsCsv(rows, L))
    toast.success(`Downloaded ${rows.length} permit${rows.length === 1 ? '' : 's'} (Work_Permit_Report_${stamp}.csv)`)
  }
  const downloadExpiring = () => {
    const list = expiringToday(permits, now())
    if (list.length === 0) return toast.info('No open permits are due to end today.')
    downloadCsv(`Work_Permits_Expiring_${stamp}.csv`, permitsCsv(list, L))
    toast.success(`Downloaded ${list.length} permit${list.length === 1 ? '' : 's'} ending today (Work_Permits_Expiring_${stamp}.csv)`)
  }

  return (
    <div>
      <PageTitle>Work Permit Management</PageTitle>
      <div className="-mt-2 mb-6 flex flex-wrap items-center justify-between gap-3">
        <Button
          variant="secondary"
          onClick={() => setShowFilter((s) => !s)}
          icon={showFilter ? <X size={20} /> : <ListFilter size={20} />}
          className={showFilter ? '' : 'shadow-[0_0_0_4px_rgba(46,49,146,0.12)]'}
          aria-expanded={showFilter}
        >
          Filter
          {activeCount > 0 && (
            <span className="ml-1 flex h-6 min-w-6 items-center justify-center rounded-full bg-navy px-1.5 text-[0.8125rem] text-white">{activeCount}</span>
          )}
        </Button>
        <Tooltip text={me.canCreate ? undefined : `${me.name} (${me.shortRole}) cannot create permits. Switch to Ravi Kumar (FM Supervisor).`}>
          <Button icon={<Plus size={20} strokeWidth={3} />} onClick={startCreate} disabled={!me.canCreate}>
            Create Work Permit
          </Button>
        </Tooltip>
      </div>

      {showFilter && <FilterCard value={draft} onChange={setDraft} onSearch={search} />}

      <Card>
        <CardHeader
          title={`Results (${rows.length})`}
          right={
            <>
              <button type="button" className="wp-link text-[1.0625rem]" onClick={downloadReport}>
                Download Report
              </button>
              <button type="button" className="wp-link text-[1.0625rem]" onClick={downloadExpiring}>
                Download Expiring Today
              </button>
            </>
          }
        />
        {chips.length > 0 && (
          <div className="-mt-2 flex flex-wrap items-center gap-2 px-6 pb-4">
            {chips.map((c) => (
              <span key={c.key} className="inline-flex items-center gap-1.5 rounded-full bg-lavender py-1 pl-3 pr-1.5 text-[0.875rem] text-navy">
                {c.label}
                <button type="button" aria-label={`Remove ${c.label}`} className="rounded-full p-0.5 hover:bg-white" onClick={() => removeChip(c.key)}>
                  <X size={14} />
                </button>
              </span>
            ))}
            <button type="button" className="wp-link ml-1 text-[0.875rem]" onClick={() => search(emptyFilter())}>
              Clear all
            </button>
          </div>
        )}
        <PermitTable
          rows={pageRows}
          startIndex={startIndex}
          empty={activeCount ? 'No permits match the current filter.' : 'No work permits yet.'}
        />
        <Pagination {...props} />
      </Card>
    </div>
  )
}
