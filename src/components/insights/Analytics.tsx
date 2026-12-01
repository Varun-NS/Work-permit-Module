import { useMemo, useState, type ReactNode } from 'react'
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip as RTooltip, XAxis, YAxis } from 'recharts'
import { AlertTriangle, ChartColumn, Download, Gauge, MapPin, Table2 } from 'lucide-react'
import type { WorkPermit } from '../../types'
import { Card } from '../ui/Card'
import { StatusText } from '../ui/misc'
import { exceptions, fmtSpan, kpis, liveAreas, stageTimes, trend, vendorScorecard } from '../../store/analytics'
import { useLookups } from '../../store/lookups'
import { useStore } from '../../store/useStore'
import { downloadCsv, toCsv } from '../../lib/csv'
import { dayKey } from '../../lib/time'
import { useNavigate } from 'react-router'

const NAVY = '#2E3192'
/** Categorical slots 1 and 2 of the validated chart palette (two series: raised, closed). */
const RAISED = '#2a78d6'
const CLOSED = '#eb6834'
const TIP = { borderRadius: 10, border: '1px solid #E3E3EA', fontSize: 13 }
const AXIS = { fontSize: 12, fill: '#55556a' }

type Drill = (title: string, ids: string[]) => void

function Panel({ title, sub, children, table, footer }: { title: string; sub?: ReactNode; children: ReactNode; table?: ReactNode; footer?: ReactNode }) {
  const [asTable, setAsTable] = useState(false)
  return (
    <Card className="flex flex-col p-5">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-[1.0625rem] font-semibold text-ink">{title}</h3>
          {sub && <div className="mt-0.5 text-[0.8125rem] text-muted">{sub}</div>}
        </div>
        {table && (
          <button
            type="button"
            onClick={() => setAsTable((t) => !t)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line px-3 py-1 text-[0.8125rem] text-navy hover:bg-lavender"
            aria-pressed={asTable}
            aria-label={`${title}: show as ${asTable ? 'chart' : 'table'}`}
          >
            {asTable ? <ChartColumn size={14} /> : <Table2 size={14} />} {asTable ? 'Chart' : 'Table'}
          </button>
        )}
      </div>
      <div className="flex-1">{asTable && table ? table : children}</div>
      {footer && <div className="mt-2 text-[0.75rem] text-muted">{footer}</div>}
    </Card>
  )
}

function MiniTable({ head, rows, onRow }: { head: string[]; rows: { key: string; cells: ReactNode[] }[]; onRow?: (key: string) => void }) {
  return (
    <div className="wp-scroll overflow-x-auto">
      <table className="w-full text-left text-[0.875rem]">
        <thead className="bg-lavender">
          <tr>
            {head.map((h, i) => (
              <th key={h} className={`whitespace-nowrap px-3 py-2 font-bold ${i ? 'text-right' : ''}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className={`border-t border-line ${onRow ? 'cursor-pointer hover:bg-page' : ''}`} onClick={onRow ? () => onRow(r.key) : undefined}>
              {r.cells.map((c, i) => (
                <td key={i} className={`px-3 py-2 ${i ? 'text-right tabular-nums' : ''}`}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const Empty = ({ children }: { children: ReactNode }) => <div className="flex h-[16rem] items-center justify-center px-4 text-center text-[0.875rem] text-muted">{children}</div>

export function Analytics({
  base,
  all,
  mine,
  range,
  now,
  onDrill,
}: {
  /** Permits this view is about (raised in the range, or the ones I worked on) */
  base: WorkPermit[]
  /** Every permit (for the live view) */
  all: WorkPermit[]
  mine: boolean
  range: { from: string; to: string }
  now: number
  onDrill: Drill
}) {
  const vendors = useStore((s) => s.masters.vendors)
  const lk = useLookups()
  const navigate = useNavigate()
  const k = useMemo(() => kpis(base, now), [base, now])
  const stages = useMemo(() => stageTimes(base), [base])
  const tr = useMemo(() => trend(base, range, now), [base, range.from, range.to, now])
  const ex = useMemo(() => exceptions(base), [base])
  const vendorRows = useMemo(() => vendorScorecard(base, vendors, now), [base, vendors, now])
  const areas = useMemo(() => liveAreas(all, lk.location), [all, lk])

  const timed = stages.filter((s) => s.count > 0)
  const longestWait = timed.filter((s) => s.waiting).sort((a, b) => b.avg - a.avg)[0]
  const exTotal = ex.reduce((s, e) => s + e.count, 0)
  const trendTotal = tr.points.reduce((s, p) => s + p.raised + p.closed, 0)
  const per = tr.unit === 'week' ? 'week' : 'day'
  const live = areas.reduce((s, a) => s + a.permits.length, 0)
  const simul = areas.filter((a) => a.simultaneous)

  const exportVendors = () =>
    downloadCsv(
      `vendor-scorecard-${dayKey(now)}.csv`,
      toCsv(
        ['Vendor', 'Permits', 'Closed', 'Avg work time', 'Finished on time %', 'Extended', 'Suspended', 'Open after work hours', 'Rejected or sent back'],
        vendorRows.map((r) => [r.name, r.permits, r.closed, r.avgWork === null ? '' : fmtSpan(r.avgWork), r.onTime ?? '', r.extended, r.suspended, r.afterHours, r.bounced]),
      ),
    )

  return (
    <section className="mt-8" aria-labelledby="perf-title">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="perf-title" className="inline-flex items-center gap-2 text-[1.375rem] text-navy">
          <Gauge size={22} /> Safety &amp; Performance
        </h2>
        <span className="text-[0.8125rem] text-muted">
          Worked out from the status log of the {base.length} permit{base.length === 1 ? '' : 's'} {mine ? 'you worked on' : 'raised'} in this period. Click anything to see the permits.
        </span>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {k.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => onDrill(t.drillTitle, t.permitIds)}
            className="flex flex-col items-start rounded-xl border border-line bg-white px-4 py-3 text-left shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition hover:border-input hover:shadow-md"
            aria-label={`${t.label}: ${t.value}. ${t.sub}. Show ${t.drillTitle.toLowerCase()}`}
          >
            <span className="text-[0.875rem] font-semibold text-ink">{t.label}</span>
            <span className="mt-1 text-[1.75rem] font-semibold tabular-nums text-navy">{t.value}</span>
            <span className="text-[0.75rem] text-muted">{t.sub}</span>
          </button>
        ))}
      </div>

      <div className="mb-5 grid gap-5 lg:grid-cols-2">
        <Panel
          title={`Raised vs closed per ${per}`}
          sub={
            <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
              Is closing keeping up with new requests?
              {(
                [
                  ['Raised', RAISED],
                  ['Closed', CLOSED],
                ] as const
              ).map(([n, c]) => (
                <span key={n} className="inline-flex items-center gap-1.5 text-ink">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: c }} /> {n}
                </span>
              ))}
            </span>
          }
          footer={trendTotal ? `Click a ${per} to see its permits.` : undefined}
          table={
            trendTotal ? (
              <MiniTable
                head={[tr.unit === 'week' ? 'Week from' : 'Day', 'Raised', 'Closed']}
                rows={tr.points.filter((p) => p.raised || p.closed).map((p) => ({ key: p.key, cells: [p.label, p.raised, p.closed] }))}
                onRow={(key) => {
                  const p = tr.points.find((x) => x.key === key)!
                  onDrill(`Raised or closed: ${tr.unit === 'week' ? 'week from ' : ''}${p.label}`, [...new Set([...p.raisedIds, ...p.closedIds])])
                }}
              />
            ) : undefined
          }
        >
          {trendTotal === 0 ? (
            <Empty>No permits raised or closed in this period.</Empty>
          ) : (
            <div className="h-[16rem]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={tr.points} margin={{ top: 8, right: 8, left: -18, bottom: 0 }} barGap={2} barCategoryGap="22%">
                  <CartesianGrid vertical={false} stroke="#ECECF2" />
                  <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: '#D5D5DE' }} tick={AXIS} minTickGap={8} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#8a8a99' }} />
                  <RTooltip cursor={{ fill: 'rgba(46,49,146,0.06)' }} contentStyle={TIP} labelFormatter={(l) => (tr.unit === 'week' ? `Week from ${l}` : String(l))} />
                  {(
                    [
                      ['raised', 'Raised', RAISED],
                      ['closed', 'Closed', CLOSED],
                    ] as const
                  ).map(([key, name, fill]) => (
                    <Bar
                      key={key}
                      dataKey={key}
                      name={name}
                      fill={fill}
                      radius={[4, 4, 0, 0]}
                      maxBarSize={28}
                      cursor="pointer"
                      onClick={(d) => {
                        const p = d as unknown as { label: string; raisedIds: string[]; closedIds: string[] }
                        onDrill(`${name}: ${tr.unit === 'week' ? 'week from ' : ''}${p.label}`, key === 'raised' ? p.raisedIds : p.closedIds)
                      }}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>

        <Panel
          title="Average time in each stage"
          sub={longestWait ? (
            <>
              Longest wait: <strong className="text-ink">{longestWait.label}</strong> ({longestWait.who}), {fmtSpan(longestWait.avg)} on average
            </>
          ) : 'Where permits wait, and for whom'}
          footer={timed.length ? 'Only finished stays are counted. Click a bar to see the permits.' : undefined}
          table={
            timed.length ? (
              <MiniTable
                head={['Stage', 'Average', 'Longest', 'Permits']}
                rows={timed.map((s) => ({ key: s.id, cells: [`${s.label} (${s.who})`, fmtSpan(s.avg), fmtSpan(s.longest), s.count] }))}
                onRow={(key) => {
                  const s = timed.find((x) => x.id === key)!
                  onDrill(`Time in stage: ${s.label}`, s.permitIds)
                }}
              />
            ) : undefined
          }
        >
          {timed.length === 0 ? (
            <Empty>No permit has moved past a stage in this period yet.</Empty>
          ) : (
            <div className="h-[16rem]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={timed} layout="vertical" margin={{ top: 0, right: 76, left: 0, bottom: 0 }} barCategoryGap="24%">
                  <CartesianGrid horizontal={false} stroke="#ECECF2" />
                  <XAxis type="number" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#8a8a99' }} unit=" h" allowDecimals />
                  <YAxis type="category" dataKey="label" width={158} tickLine={false} axisLine={{ stroke: '#D5D5DE' }} tick={AXIS} interval={0} />
                  <RTooltip
                    cursor={{ fill: 'rgba(46,49,146,0.06)' }}
                    contentStyle={TIP}
                    formatter={(_v, _n, item) => {
                      const s = item.payload as (typeof timed)[number]
                      return [`${fmtSpan(s.avg)} average · longest ${fmtSpan(s.longest)} · ${s.count} permit${s.count === 1 ? '' : 's'}`, s.who]
                    }}
                  />
                  <Bar dataKey="hours" fill={NAVY} radius={[0, 4, 4, 0]} maxBarSize={22} cursor="pointer" onClick={(d) => {
                    const s = d as unknown as (typeof timed)[number]
                    onDrill(`Time in stage: ${s.label}`, s.permitIds)
                  }}>
                    <LabelList dataKey="avg" position="right" formatter={(v) => fmtSpan(Number(v))} style={{ fontSize: 12, fill: '#212121' }} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>
      </div>

      <div className={`mb-5 grid gap-5 ${mine ? '' : 'lg:grid-cols-2'}`}>
        <Panel
          title="Exceptions"
          sub="Permits that went off the normal path"
          footer={exTotal ? 'A permit can appear in more than one row. Click a bar to see the permits.' : undefined}
          table={
            exTotal ? (
              <MiniTable
                head={['Exception', 'Permits', 'Times']}
                rows={ex.map((e) => ({ key: e.id, cells: [e.name, e.count, e.times] }))}
                onRow={(key) => {
                  const e = ex.find((x) => x.id === key)!
                  onDrill(e.name, e.permitIds)
                }}
              />
            ) : undefined
          }
        >
          {exTotal === 0 ? (
            <Empty>No rejections, send-backs, stops or late work in this period.</Empty>
          ) : (
            <div className="h-[16rem]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={ex} layout="vertical" margin={{ top: 0, right: 36, left: 0, bottom: 0 }} barCategoryGap="22%">
                  <CartesianGrid horizontal={false} stroke="#ECECF2" />
                  <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#8a8a99' }} />
                  <YAxis type="category" dataKey="name" width={178} tickLine={false} axisLine={{ stroke: '#D5D5DE' }} tick={AXIS} interval={0} />
                  <RTooltip
                    cursor={{ fill: 'rgba(46,49,146,0.06)' }}
                    contentStyle={TIP}
                    formatter={(_v, _n, item) => {
                      const e = item.payload as (typeof ex)[number]
                      return [`${e.count} permit${e.count === 1 ? '' : 's'}${e.times > e.count ? ` (${e.times} times)` : ''}`, 'Permits']
                    }}
                  />
                  <Bar dataKey="count" fill={NAVY} radius={[0, 4, 4, 0]} maxBarSize={18} cursor="pointer" onClick={(d) => {
                    const e = d as unknown as (typeof ex)[number]
                    onDrill(e.name, e.permitIds)
                  }}>
                    <LabelList dataKey="count" position="right" style={{ fontSize: 12, fill: '#212121' }} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>

        {!mine && (
          <Panel
            title="Live work by area"
            sub={
              <>
                Now, across the site: {live} permit{live === 1 ? '' : 's'} issued, validated, in progress or suspended
                {simul.length > 0 && (
                  <>
                    {' '}
                    · <strong className="text-[#B45309]">{simul.length} area{simul.length === 1 ? '' : 's'} with simultaneous work</strong>
                  </>
                )}
              </>
            }
            footer="Not affected by the date range. Click a permit to open it."
          >
            {areas.length === 0 ? (
              <Empty>No work is live on site right now.</Empty>
            ) : (
              <ul className="wp-scroll max-h-[16rem] space-y-2.5 overflow-y-auto pr-1">
                {areas.map((a) => (
                  <li key={a.key} className={`rounded-xl border px-3.5 py-2.5 ${a.simultaneous ? 'border-[#F5C07A] bg-[#FFF8EE]' : 'border-line'}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[0.9375rem] font-semibold text-ink">
                        <MapPin size={15} className="text-navy" /> {a.building} / {a.floor}
                      </span>
                      {a.simultaneous && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#FDE7C8] px-2.5 py-0.5 text-[0.75rem] font-semibold text-[#8A4B00]">
                          <AlertTriangle size={12} /> {a.sameSpot ? 'Same location' : 'Simultaneous work'}: {a.permits.length} permits
                        </span>
                      )}
                    </div>
                    <ul className="mt-1.5 space-y-1">
                      {a.permits.map((p) => (
                        <li key={p.id}>
                          <button
                            type="button"
                            onClick={() => navigate(`/work-permits/${p.id}`)}
                            className="flex w-full flex-wrap items-baseline gap-x-2 rounded text-left text-[0.8125rem] hover:bg-page"
                          >
                            <span className="font-semibold text-navy">#{p.reference}</span>
                            <span className="text-ink">{lk.permitType(p.permitTypeId)?.name}</span>
                            <span className="text-muted">· {lk.location(p.locationId)?.location}</span>
                            <StatusText status={p.status} className="text-[0.8125rem]" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        )}
      </div>

      {!mine && (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-5">
            <div>
              <h3 className="text-[1.25rem] text-ink">Vendor scorecard ({vendorRows.length})</h3>
              <div className="text-[0.8125rem] text-muted">How each vendor's permits went in this period. Click a row to see the permits.</div>
            </div>
            <button
              type="button"
              disabled={!vendorRows.length}
              onClick={exportVendors}
              className="inline-flex items-center gap-1.5 text-[0.9375rem] text-navy hover:underline disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download size={16} /> Download Scorecard
            </button>
          </div>
          {vendorRows.length === 0 ? (
            <div className="px-6 pb-8 text-center text-[0.875rem] text-muted">No permits raised in this period.</div>
          ) : (
            <MiniTable
              head={['Vendor', 'Permits', 'Closed', 'Avg work time', 'Finished on time', 'Extended', 'Suspended', 'Open after hours', 'Rejected / sent back']}
              rows={vendorRows.map((r) => ({
                key: r.id,
                cells: [
                  <span className="font-semibold text-ink">{r.name}</span>,
                  r.permits,
                  r.closed,
                  r.avgWork === null ? '-' : fmtSpan(r.avgWork),
                  r.onTime === null ? '-' : <span className={r.onTime < 80 ? 'font-semibold text-[#B71C1C]' : ''}>{r.onTime}%</span>,
                  r.extended,
                  r.suspended,
                  r.afterHours,
                  r.bounced,
                ],
              }))}
              onRow={(key) => {
                const r = vendorRows.find((x) => x.id === key)!
                onDrill(`Vendor: ${r.name}`, r.permitIds)
              }}
            />
          )}
        </Card>
      )}
    </section>
  )
}
