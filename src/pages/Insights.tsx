import { useEffect, useMemo, useState } from 'react'
import { useStartCreate } from '../components/permit/QrScan'
import { useNavigate } from 'react-router'
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip as RTooltip, XAxis, YAxis } from 'recharts'
import { CalendarDays, Plus, Table2, ChartColumn, UserRound, Building2, X } from 'lucide-react'
import { Card, PageTitle } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Field'
import { DataTable } from '../components/ui/DataTable'
import { StatusText, Tooltip } from '../components/ui/misc'
import { useMe, useStore } from '../store/useStore'
import { countBy, expiringSoon, inRange, myExpiringSoon, myInvolvedPermits, myMetrics, profileSlots, rangeDates, RANGE_LABEL, tiles, type Bar as BarDatum, type RangeKey } from '../store/insights'
import { PermitTable } from '../components/permit/PermitTable'
import { Analytics } from '../components/insights/Analytics'
import { SLOT_LABEL } from '../store/lifecycle'
import { filterToParams, emptyFilter } from '../store/filters'
import { nextActor } from '../store/lifecycle'
import { STATUS_STYLE } from '../lib/status'
import { fmtDateTime, fmtDuration, fmtDate, fromInputDate } from '../lib/time'
import { now } from '../lib/clock'
import { PROFILE_BY_ID } from '../data/profiles'
import type { PermitFilter } from '../types'

const NAVY = '#2E3192'

function ChartCard({ title, data, onBar, empty }: { title: string; data: BarDatum[]; onBar: (b: BarDatum) => void; empty: string }) {
  const [asTable, setAsTable] = useState(false)
  const total = data.reduce((s, d) => s + d.count, 0)
  return (
    <Card className="p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="text-[1.0625rem] font-semibold text-ink">{title}</h3>
        <button
          type="button"
          onClick={() => setAsTable((t) => !t)}
          className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1 text-[0.8125rem] text-navy hover:bg-lavender"
          aria-pressed={asTable}
        >
          {asTable ? <ChartColumn size={14} /> : <Table2 size={14} />} {asTable ? 'Chart' : 'Table'}
        </button>
      </div>
      {total === 0 ? (
        <div className="flex h-[17.5rem] items-center justify-center text-[0.875rem] text-muted">{empty}</div>
      ) : asTable ? (
        <table className="w-full text-left text-[0.875rem]">
          <thead className="bg-lavender">
            <tr>
              <th className="px-3 py-2 font-bold">{title.replace('By ', '')}</th>
              <th className="px-3 py-2 text-right font-bold">Permits</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.id} className="cursor-pointer border-t border-line hover:bg-page" onClick={() => onBar(d)}>
                <td className="px-3 py-2">{d.name}</td>
                <td className="px-3 py-2 text-right tabular-nums">{d.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="h-[17.5rem]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 22, right: 8, left: -18, bottom: 0 }} barCategoryGap="28%">
              <CartesianGrid vertical={false} stroke="#ECECF2" />
              <XAxis dataKey="name" tickLine={false} axisLine={{ stroke: '#D5D5DE' }} tick={{ fontSize: 12, fill: '#55556a' }} interval={0} />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#8a8a99' }} />
              <RTooltip
                cursor={{ fill: 'rgba(46,49,146,0.06)' }}
                contentStyle={{ borderRadius: 10, border: '1px solid #E3E3EA', fontSize: 13 }}
                formatter={(v) => [`${v} permit${v === 1 ? '' : 's'}`, 'Permits']}
              />
              <Bar dataKey="count" fill={NAVY} radius={[4, 4, 0, 0]} maxBarSize={64} cursor="pointer" onClick={(d) => onBar(d as unknown as BarDatum)}>
                <LabelList dataKey="count" position="top" style={{ fontSize: 12, fill: '#212121' }} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
      <div className="mt-2 text-[0.75rem] text-muted">Click a bar to open the matching permits.</div>
    </Card>
  )
}

export default function Insights() {
  const permits = useStore((s) => s.permits)
  const masters = useStore((s) => s.masters)
  const showAnalytics = useStore((s) => s.settings.features.analytics)
  const me = useMe()
  const startCreate = useStartCreate()
  const navigate = useNavigate()
  const [range, setRange] = useState<RangeKey>('30d')
  const [custom, setCustom] = useState({ from: '', to: '' })
  const t = now()
  const dates = rangeDates(range, t, custom)
  const customError = range === 'custom' && custom.from && custom.to && custom.from > custom.to ? '"To" must be on or after "From"' : ''

  const [view, setView] = useState<'mine' | 'site'>('mine')
  const [drill, setDrill] = useState<{ title: string; ids: string[] } | null>(null)
  const mine = view === 'mine'
  // The opened permit list belongs to one period and one person.
  useEffect(() => setDrill(null), [range, custom.from, custom.to, me.id])

  // Site Overview: permits raised in the range, by current status. My Insights: what this person did (status log).
  const scoped = useMemo(() => (customError ? [] : inRange(permits, dates)), [permits, dates.from, dates.to, customError])
  const slots = useMemo(() => profileSlots(me, permits, masters.mappings), [me, permits, masters.mappings])
  const myTiles = useMemo(() => (customError ? [] : myMetrics(permits, me, slots, dates)), [permits, me, slots, dates.from, dates.to, customError])
  const involved = useMemo(() => (customError ? [] : myInvolvedPermits(permits, me, dates)), [permits, me, dates.from, dates.to, customError])
  const tileData = tiles(scoped)
  const chartBase = mine ? involved : scoped
  const byType = countBy(chartBase, masters.permitTypes, (p) => p.permitTypeId)
  const byVendor = countBy(chartBase, masters.vendors, (p) => p.vendorId)
  const soon = mine ? myExpiringSoon(permits, me, t, 2) : expiringSoon(permits, t, 2)
  const drillRows = drill ? permits.filter((p) => drill.ids.includes(p.id)).sort((a, b) => b.reference.localeCompare(a.reference)) : []
  const openDrill = (title: string, ids: string[]) => {
    setDrill({ title, ids })
    requestAnimationFrame(() => document.getElementById('insight-drill')?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  const goList = (patch: Partial<PermitFilter>) => {
    const f: PermitFilter = { ...emptyFilter(), dateWise: 'createdOn', from: dates.from, to: dates.to, ...patch }
    navigate(`/work-permits?${filterToParams(f).toString()}`)
  }

  const rangeText =
    range === 'all' ? 'All time' : dates.from && dates.to ? `${fmtDate(fromInputDate(dates.from))} to ${fmtDate(fromInputDate(dates.to))}` : 'Select dates'

  return (
    <div>
      <PageTitle
        right={
          <Tooltip text={me.canCreate ? undefined : `${me.name} (${me.shortRole}) cannot create permits.`}>
            <Button icon={<Plus size={20} strokeWidth={3} />} onClick={startCreate} disabled={!me.canCreate}>
              Create Work Permit
            </Button>
          </Tooltip>
        }
      >
        Work Permit Insights
      </PageTitle>

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Insights view" className="mr-3 inline-flex overflow-hidden rounded-full border border-navy">
          {(
            [
              ['mine', 'My Insights', UserRound],
              ['site', 'Site Overview', Building2],
            ] as const
          ).map(([k, label, Icon]) => (
            <button
              key={k}
              role="tab"
              aria-selected={view === k}
              onClick={() => {
                setView(k)
                setDrill(null)
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 text-[0.9375rem] ${view === k ? 'bg-navy text-white' : 'bg-white text-navy hover:bg-lavender'}`}
            >
              <Icon size={16} /> {label}
            </button>
          ))}
        </div>
        <span className="inline-flex items-center gap-2 text-[0.9375rem] text-ink">
          <CalendarDays size={18} className="text-navy" /> {mine ? 'Activity in' : 'Raised in'}
        </span>
        <select value={range} onChange={(e) => setRange(e.target.value as RangeKey)} className="wp-input h-[2.5rem] w-[11.25rem]" aria-label="Date range">
          {(Object.keys(RANGE_LABEL) as RangeKey[]).map((k) => (
            <option key={k} value={k}>
              {RANGE_LABEL[k]}
            </option>
          ))}
        </select>
        {range === 'custom' && (
          <>
            <Input type="date" className="h-[2.5rem] w-[10.625rem]" value={custom.from} onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))} aria-label="From" />
            <span className="text-muted">to</span>
            <Input type="date" className="h-[2.5rem] w-[10.625rem]" value={custom.to} onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))} invalid={!!customError} aria-label="To" />
          </>
        )}
        <span className="text-[0.875rem] text-muted">{customError || rangeText}</span>
      </div>

      {mine && (
        <p className="-mt-2 mb-4 text-[0.875rem] text-muted">
          {me.name} · {slots.map((x) => SLOT_LABEL[x]).join(', ') || 'No responsibilities'}. Counts come from the status log: what you did in this period. "Waiting for my action" is
          live.
        </p>
      )}
      {mine ? (
        <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4">
          {myTiles.map((tile, i) => (
            <button
              key={tile.key}
              type="button"
              onClick={() => openDrill(tile.label, tile.permitIds)}
              className={`group flex items-stretch overflow-hidden rounded-xl border bg-white text-left shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition hover:border-input hover:shadow-md ${
                drill?.title === tile.label ? 'border-navy ring-2 ring-navy/20' : 'border-line'
              }`}
              aria-label={`${tile.label}: ${tile.count}. Show permits`}
            >
              <span className="w-1.5 shrink-0" style={{ background: i === 0 ? '#E30613' : NAVY }} />
              <span className="flex flex-1 flex-col items-end px-4 py-3">
                <span className="text-right text-[0.875rem] font-semibold text-ink">{tile.label}</span>
                <span className="mt-1 text-[1.75rem] font-semibold tabular-nums text-navy">{tile.count}</span>
              </span>
            </button>
          ))}
        </div>
      ) : (
        <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        {tileData.map((tile) => {
          const color = tile.status ? STATUS_STYLE[tile.status].bg : NAVY
          return (
            <button
              key={tile.key}
              type="button"
              onClick={() => goList({ status: tile.status ?? '' })}
              className="group flex items-stretch overflow-hidden rounded-xl border border-line bg-white text-left shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition hover:border-input hover:shadow-md"
              aria-label={`${tile.label}: ${tile.count}. Open list`}
            >
              <span className="w-1.5 shrink-0" style={{ background: color }} />
              <span className="flex flex-1 flex-col items-end px-4 py-3">
                <span className="text-[0.875rem] font-semibold text-ink">{tile.label}</span>
                <span className="mt-1 text-[1.75rem] font-semibold tabular-nums text-navy">{tile.count}</span>
              </span>
            </button>
          )
        })}
      </div>
      )}

      {drill && (
        <Card className="mb-6">
          <div id="insight-drill" className="scroll-mt-28" />
          <div className="flex items-center justify-between gap-3 px-6 py-4">
            <h2 className="text-[1.25rem] text-ink">
              {drill.title} ({drillRows.length})
            </h2>
            <button type="button" onClick={() => setDrill(null)} className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1 text-[0.8125rem] text-muted hover:bg-page">
              Close <X size={14} />
            </button>
          </div>
          <PermitTable rows={drillRows} empty="No permits in this period." />
        </Card>
      )}

      <div className="mb-6 grid gap-5 lg:grid-cols-2">
        <ChartCard
          title={mine ? 'My Permits by Nature of Work' : 'By Nature of Work'}
          data={byType}
          empty={mine ? 'You did not act on any permits in this period.' : 'No permits raised in this period.'}
          onBar={(b) => (mine ? openDrill(`My permits: ${b.name}`, involved.filter((p) => p.permitTypeId === b.id).map((p) => p.id)) : goList({ permitTypeId: b.id }))}
        />
        <ChartCard
          title={mine ? 'My Permits by Vendor' : 'By Vendor'}
          data={byVendor}
          empty={mine ? 'You did not act on any permits in this period.' : 'No permits raised in this period.'}
          onBar={(b) => (mine ? openDrill(`My permits: ${b.name}`, involved.filter((p) => p.vendorId === b.id).map((p) => p.id)) : goList({ vendorId: b.id }))}
        />
      </div>

      <Card>
        <div className="flex flex-wrap items-baseline justify-between gap-2 px-6 py-5">
          <h2 className="text-[1.25rem] text-ink">
            {mine ? 'My permits expiring in the next 2 hours' : 'Expiring in the next 2 hours'} ({soon.length})
          </h2>
          <span className="text-[0.8125rem] text-muted">
            {mine ? 'Permits you raised or must act on next.' : 'All open permits.'} Regardless of date range; overdue work in progress is included.
          </span>
        </div>
        <DataTable
          compact
          rows={soon}
          rowKey={(p) => p.id}
          onRowClick={(p) => navigate(`/work-permits/${p.id}`)}
          empty="No open permits end in the next 2 hours."
          columns={[
            {
              key: 'ref',
              header: 'Permit',
              minWidth: 150,
              render: (p) => (
                <div>
                  <div>#{p.reference}</div>
                  <StatusText status={p.status} className="text-[0.875rem]" />
                </div>
              ),
            },
            { key: 'title', header: 'Title', minWidth: 260, render: (p) => p.title },
            { key: 'type', header: 'Nature of Work', minWidth: 140, render: (p) => masters.permitTypes.find((x) => x.id === p.permitTypeId)?.name },
            { key: 'end', header: 'Planned End', minWidth: 150, render: (p) => fmtDateTime(p.plannedEnd) },
            {
              key: 'left',
              header: 'Time Left',
              minWidth: 130,
              render: (p) =>
                p.plannedEnd < t ? (
                  <span className="font-semibold text-[#B71C1C]">Overdue {fmtDuration(t - p.plannedEnd)}</span>
                ) : (
                  <span className="font-semibold text-[#E65100]">{fmtDuration(p.plannedEnd - t)}</span>
                ),
            },
            {
              key: 'next',
              header: 'Next Action By',
              minWidth: 170,
              render: (p) => {
                const n = nextActor(p)
                return n ? PROFILE_BY_ID[n].name : '-'
              },
            },
          ]}
        />
      </Card>

      {showAnalytics && <Analytics base={chartBase} all={permits} mine={mine} range={customError ? { from: '', to: '' } : dates} now={t} onDrill={openDrill} />}
    </div>
  )
}
