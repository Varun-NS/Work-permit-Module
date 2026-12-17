import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { ArrowLeft, LoaderCircle, Printer } from 'lucide-react'
import type { ChecklistResponse, ChecklistSnapshot, HelpdeskTicket, PermitStatus, StatusLog, WorkPermit } from '../types'
import { ticketsByItem } from '../store/helpdesk'
import { Logo } from '../components/layout/Logo'
import { StatusBadge } from '../components/ui/misc'
import { useStore } from '../store/useStore'
import { makeLookups } from '../store/lookups'
import { PROFILE_BY_ID } from '../data/profiles'
import { KIND_LABEL } from '../components/permit/VendorVerification'
import { getFile, fmtBytes } from '../lib/files'
import { fmtDateTime, fmtDuration } from '../lib/time'
import { now } from '../lib/clock'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-5 break-inside-avoid">
      <h2 className="mb-2 border-b-2 border-navy pb-1 text-[0.8125rem] font-bold uppercase tracking-wide text-navy">{title}</h2>
      {children}
    </section>
  )
}

function KV({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-[0.7812rem]">
      {rows.map(([k, v]) => (
        <div key={k} className="flex gap-2">
          <dt className="w-[9.375rem] shrink-0 text-[#555]">{k}</dt>
          <dd className="font-semibold text-ink">{v === '' || v == null ? '-' : v}</dd>
        </div>
      ))}
    </dl>
  )
}

const th = 'border border-[#cfd0e6] bg-lavender px-2 py-1.5 text-left font-bold'
const td = 'border border-[#d9d9e3] px-2 py-1.5 align-top'

function ChecklistTable({ snap, resp, files, tickets = {} }: { snap: ChecklistSnapshot; resp?: ChecklistResponse; files: Record<string, string>; tickets?: Record<string, HelpdeskTicket> }) {
  if (!resp) return <p className="text-[0.7812rem] text-[#555]">Not submitted.</p>
  return (
    <>
      <p className="mb-1.5 text-[0.75rem] text-[#555]">
        {snap.name}. Submitted by {resp.byName} (on behalf of vendor) on {fmtDateTime(resp.at)}
        {resp.reconfirmedBy ? `; re-confirmed by ${resp.reconfirmedBy} on ${fmtDateTime(resp.reconfirmedAt)}` : ''}.
      </p>
      <table className="w-full border-collapse text-[0.75rem]">
        <thead>
          <tr>
            <th className={`${th} w-8`}>#</th>
            <th className={th}>Item</th>
            <th className={`${th} w-[9.375rem]`}>Answer</th>
            <th className={`${th} w-[11.25rem]`}>Comment</th>
          </tr>
        </thead>
        <tbody>
          {[...snap.items]
            .sort((a, b) => a.order - b.order)
            .map((it, i) => {
              const a = resp.answers[it.id]
              return (
                <tr key={it.id} className="break-inside-avoid">
                  <td className={td}>{i + 1}</td>
                  <td className={td}>
                    {it.question}
                    {it.critical && <span className="ml-1.5 text-[0.625rem] font-bold text-[#C62828]">CRITICAL</span>}
                  </td>
                  <td className={td}>
                    {it.answerType === 'photo' ? (
                      a?.value && files[a.value] ? <img src={files[a.value]} alt={it.question} className="h-[4.375rem] rounded border border-line object-cover" /> : '-'
                    ) : (
                      <span className={a?.value === 'No' ? 'font-bold text-[#C62828]' : a?.value === 'Yes' ? 'font-bold text-[#2E7D32]' : ''}>{a?.value || '-'}</span>
                    )}
                    {tickets[it.id] && <div className="mt-0.5 text-[0.6875rem] font-semibold text-[#1565C0]">Helpdesk ticket {tickets[it.id].number}</div>}
                    {(a?.photos?.length ?? 0) > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {a!.photos!.map((f, n) => (files[f] ? <img key={f} src={files[f]} alt={`Proof photo ${n + 1}`} className="h-[3.25rem] rounded border border-line object-cover" /> : null))}
                      </div>
                    )}
                  </td>
                  <td className={td}>{a?.comment || '-'}</td>
                </tr>
              )
            })}
        </tbody>
      </table>
    </>
  )
}

const STEPS: PermitStatus[] = ['Requested', 'Approved', 'Prepared', 'Issued', 'Validated', 'Work In Progress', 'Pending Review', 'Closed']

/** The sign-off in force for a step: the latest one, unless the permit was sent back to an earlier step since. */
function signedOff(p: WorkPermit, from: PermitStatus, to: PermitStatus): StatusLog | undefined {
  const i = p.statusLog.findLastIndex((l) => l.from === from && l.to === to)
  if (i < 0) return undefined
  const undone = p.statusLog.slice(i + 1).some((l) => STEPS.includes(l.to) && STEPS.indexOf(l.to) < STEPS.indexOf(to))
  return undone ? undefined : p.statusLog[i]
}

export default function PrintPermit() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const permit = useStore((s) => s.permits.find((p) => p.id === id))
  const masters = useStore((s) => s.masters)
  const settings = useStore((s) => s.settings)
  const viewer = PROFILE_BY_ID[useStore((s) => s.profileId)]
  const L = useMemo(() => makeLookups(masters), [masters])
  const [files, setFiles] = useState<Record<string, string> | null>(null)
  const printedAt = useMemo(() => now(), [])

  // Load every image the page needs (checklist photos, vendor verification photos or signature) before printing.
  useEffect(() => {
    if (!permit) return
    const ids = [
      ...[permit.readiness, permit.work].flatMap((r, i) =>
        r ? (i === 0 ? permit.readinessChecklist : permit.workChecklist).items.filter((it) => it.answerType === 'photo').map((it) => r.answers[it.id]?.value).filter(Boolean) : [],
      ),
      ...[permit.readiness, permit.work].flatMap((r) => (r ? Object.values(r.answers).flatMap((a) => a.photos ?? []) : [])),
      ...(permit.work?.signatureFileId ? [permit.work.signatureFileId] : []),
      ...(permit.work?.verification?.photos.map((x) => x.fileId) ?? []),
    ] as string[]
    Promise.all(ids.map(async (fid) => [fid, (await getFile(fid)) ?? ''] as const)).then((pairs) => setFiles(Object.fromEntries(pairs)))
  }, [permit])

  // Print once, even if the permit is updated from another tab while this page is open.
  const printed = useRef(false)
  useEffect(() => {
    if (!files || printed.current || params.get('autoprint') === '0') return
    const t = window.setTimeout(() => {
      printed.current = true
      window.print()
    }, 400)
    return () => window.clearTimeout(t)
  }, [files, params])

  useEffect(() => {
    if (!permit?.reference) return
    const title = document.title
    document.title = `${permit.reference} - Work Permit`
    return () => {
      document.title = title
    }
  }, [permit?.reference])

  if (!permit)
    return (
      <div className="p-10 text-center">
        <p className="mb-4 text-muted">Permit not found in this browser.</p>
        <button className="wp-link" onClick={() => navigate('/work-permits')}>
          Back to Work Permits
        </button>
      </div>
    )

  const p = permit
  const loc = L.location(p.locationId)
  const ended = ['Rejected', 'Cancelled', 'Expired'].includes(p.status)
  const person = (pid: keyof typeof PROFILE_BY_ID) => `${PROFILE_BY_ID[pid].name} (${PROFILE_BY_ID[pid].shortRole})`
  const signOff: [string, string, StatusLog | undefined][] = [
    ['Requested by', person(p.requesterId), p.statusLog.find((l) => l.action === 'Created')],
    ['Approved by', person(p.actors.approver), signedOff(p, 'Requested', 'Approved')],
    ['Readiness prepared by', person(p.requesterId), signedOff(p, 'Approved', 'Prepared')],
    ['Issued by', person(p.actors.issuer), signedOff(p, 'Prepared', 'Issued')],
    ['Validated by', person(p.actors.validator), signedOff(p, 'Issued', 'Validated')],
    ['Reviewed and closed by', person(p.actors.reviewer), signedOff(p, 'Pending Review', 'Closed')],
  ]

  return (
    <div className="min-h-full bg-[#e9e9ef] print:bg-white">
      <div className="no-print sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-line bg-white px-5 py-3">
        <button onClick={() => navigate(`/work-permits/${p.id}`)} className="inline-flex items-center gap-2 text-[0.9375rem] text-navy hover:underline">
          <ArrowLeft size={18} /> Back to {p.reference}
        </button>
        <span className="text-[0.8125rem] text-muted">{files ? 'Choose "Save as PDF" in the print dialog to download.' : 'Loading photos and signature…'}</span>
        <button
          onClick={() => window.print()}
          disabled={!files}
          className="inline-flex h-10 items-center gap-2 rounded-full bg-navy px-5 text-[0.9375rem] text-white hover:bg-navy-dark disabled:opacity-50"
        >
          {files ? <Printer size={17} /> : <LoaderCircle size={17} className="animate-spin" />} Print / Save as PDF
        </button>
      </div>

      <article className="relative mx-auto my-6 w-[210mm] max-w-full overflow-hidden bg-white px-[12mm] py-[10mm] shadow-lg print:my-0 print:w-auto print:px-0 print:py-0 print:shadow-none">
        <div aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center print:fixed">
          <span className="-rotate-[30deg] select-none whitespace-nowrap text-[2.75rem] font-extrabold tracking-wide text-[#C62828] opacity-[0.07]">DEMO – NOT A VALID PERMIT</span>
        </div>

        <header className="mb-5 flex items-start justify-between gap-6 border-b border-line pb-4">
          <div>
            <Logo />
            <div className="mt-2 text-[0.75rem] text-[#555]">{L.siteLabel}</div>
            <div className="text-[0.75rem] text-[#555]">{masters.site.group}</div>
          </div>
          <div className="text-right">
            <div className="text-[1.375rem] font-bold text-navy">WORK PERMIT</div>
            <div className="text-[1.125rem] font-semibold text-ink">{p.reference}</div>
            <div className="mt-1">
              <StatusBadge status={p.status} />
            </div>
          </div>
        </header>

        <h1 className="mb-1 text-[1.0625rem] font-semibold text-ink">{p.title}</h1>
        <p className="mb-4 whitespace-pre-line text-[0.7812rem] text-[#333]">{p.description}</p>

        <Section title="Work Permit Information">
          <KV
            rows={[
              ['Nature of Work', L.permitType(p.permitTypeId)?.name],
              ['Type of Work', L.typeOfWork(p.typeOfWorkId)?.name],
              ['Type of Request', p.typeOfRequest],
              [p.assetType === 'Equipment' ? 'Equipment' : 'Type', p.assetType === 'Equipment' ? L.asset(p.assetId)?.name : 'Space'],
              ['Building / Floor', loc ? `${loc.building} / ${loc.floor}` : '-'],
              ['Location', loc?.location],
              ['Requestee', p.requestee === 'Other' ? [p.requesteeName, p.requesteeMobile, p.requesteeEmail].filter(Boolean).join(', ') : 'Self'],
              ['Created On', fmtDateTime(p.createdAt)],
              ...(settings.showPoReference ? ([['PO Reference', p.poReference]] as [string, ReactNode][]) : []),
              ['Checklists', `${p.readinessChecklist.name}; ${p.workChecklist.name}`],
            ]}
          />
          {settings.showEhsInfo && (
            <p className="mt-2 text-[0.7812rem]">
              <span className="text-[#555]">Hazards and Precautions: </span>
              <span className="font-semibold">{p.hazards || '-'}</span>
            </p>
          )}
        </Section>

        <Section title="Vendor and Schedule">
          <KV
            rows={[
              ['Vendor', L.vendor(p.vendorId)?.name],
              ['Contact', `${p.vendorContact}, ${p.vendorMobile}`],
              ['No. of Workers', p.workers],
              ['Planned Window', `${fmtDateTime(p.plannedStart)} to ${fmtDateTime(p.plannedEnd)} (${fmtDuration(p.plannedEnd - p.plannedStart)})`],
              ['Actual Start', fmtDateTime(p.actualStart)],
              ['Actual End', fmtDateTime(p.actualEnd)],
              ['Extensions', p.extensions.length ? p.extensions.map((e) => `${fmtDateTime(e.oldEnd)} → ${fmtDateTime(e.newEnd)}`).join('; ') : 'None'],
              ...(p.fireWatchRequired ? ([['Fire Watch', p.fireWatch ? `${p.fireWatch.by}, completed ${fmtDateTime(p.fireWatch.at)}` : 'Required at closure']] as [string, ReactNode][]) : []),
            ]}
          />
        </Section>

        <Section title="Sign-off">
          <table className="w-full border-collapse text-[0.75rem]">
            <thead>
              <tr>
                <th className={th}>Step</th>
                <th className={th}>Person</th>
                <th className={th}>Date &amp; Time</th>
              </tr>
            </thead>
            <tbody>
              {signOff.map(([step, who, log]) => (
                <tr key={step}>
                  <td className={td}>{step}</td>
                  <td className={td}>{log ? `${log.byName}, ${log.byRole}` : <span className="text-[#888]">{ended ? `Not done (permit ${p.status})` : `Pending: ${who}`}</span>}</td>
                  <td className={td}>{log ? fmtDateTime(log.at) : '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>

        {p.readiness && (
          <Section title="Preparedness Checklist">
            <ChecklistTable snap={p.readinessChecklist} resp={p.readiness} files={files ?? {}} tickets={ticketsByItem(p, 'readiness')} />
          </Section>
        )}

        {p.work && (
        <Section title="Work Checklist">
          <ChecklistTable snap={p.workChecklist} resp={p.work} files={files ?? {}} tickets={ticketsByItem(p, 'work')} />
          {p.work && (
            <div className="mt-3 grid grid-cols-2 gap-6 text-[0.7812rem]">
              {/* Remarks already appear as a checklist item when the template has one */}
              {p.workChecklist.items.some((i) => i.answerType === 'text' && /remark/i.test(i.question)) ? (
                <div />
              ) : (
                <div>
                  <div className="text-[#555]">Remarks</div>
                  <div className="font-semibold">{p.work.remarks || '-'}</div>
                </div>
              )}
              {p.work.signatureFileId ? (
                <div>
                  <div className="text-[#555]">Signature (on behalf of vendor)</div>
                  {files?.[p.work.signatureFileId] ? <img src={files[p.work.signatureFileId]} alt="Signature" className="mt-1 h-[4.375rem] border-b border-[#999]" /> : <span>-</span>}
                </div>
              ) : (
                <div />
              )}
            </div>
          )}
          {p.work?.verification && (
            <div className="mt-3 break-inside-avoid text-[0.7812rem]">
              <div className="mb-1 font-semibold">
                Vendor verification: {p.work.verification.personName} · {p.work.verification.idType}
                {p.work.verification.idNumber ? ` ${p.work.verification.idNumber}` : ''}
                {p.vendorChecked ? ` · checked by ${p.vendorChecked.by}, ${fmtDateTime(p.vendorChecked.at)}` : ' · not yet checked'}
              </div>
              <div className="flex flex-wrap gap-3">
                {p.work.verification.photos.map((ph) => (
                  <figure key={ph.id} className="text-center">
                    {files?.[ph.fileId] ? <img src={files[ph.fileId]} alt={KIND_LABEL[ph.kind]} className="h-[5.5rem] w-auto border border-[#ccc] object-contain" /> : <span>-</span>}
                    <figcaption className="mt-0.5 text-[0.6875rem] text-[#555]">
                      {KIND_LABEL[ph.kind]}
                      {ph.caption ? `: ${ph.caption}` : ''}
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>
          )}
        </Section>
        )}

        {p.spareParts.length > 0 && (
          <Section title="Spare Parts">
            <table className="w-full border-collapse text-[0.75rem]">
              <thead>
                <tr>
                  <th className={th}>Part</th>
                  <th className={th}>Allocated</th>
                  <th className={th}>Used</th>
                </tr>
              </thead>
              <tbody>
                {p.spareParts.map((s) => (
                  <tr key={s.id}>
                    <td className={td}>{s.part}</td>
                    <td className={td}>{s.allocated}</td>
                    <td className={td}>{s.used}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Section>
        )}

        {p.attachments.length > 0 && (
          <Section title="Attachments">
            <ul className="list-disc pl-5 text-[0.7812rem]">
              {p.attachments.map((a) => (
                <li key={a.id}>
                  {a.name} ({fmtBytes(a.size)})
                </li>
              ))}
            </ul>
          </Section>
        )}

        <Section title="Status Log">
          <table className="w-full border-collapse text-[0.7188rem]">
            <thead>
              <tr>
                <th className={th}>Date &amp; Time</th>
                <th className={th}>Action</th>
                <th className={th}>From → To</th>
                <th className={th}>By</th>
                <th className={th}>Comment</th>
              </tr>
            </thead>
            <tbody>
              {p.statusLog.map((l) => (
                <tr key={l.id} className="break-inside-avoid">
                  <td className={`${td} whitespace-nowrap`}>{fmtDateTime(l.at)}</td>
                  <td className={td}>{l.action}</td>
                  <td className={`${td} whitespace-nowrap`}>
                    {l.from ?? '-'} → {l.to}
                  </td>
                  <td className={td}>
                    {l.byName}
                    <div className="text-[0.6562rem] text-[#666]">{l.byRole}</div>
                  </td>
                  <td className={td}>{l.comment || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>

        <footer className="mt-6 border-t border-line pt-2 text-[0.6562rem] text-[#666]">
          Printed {fmtDateTime(printedAt)} by {viewer.name}. Generated by the SoCampus Work Permit prototype from sample data. This document is not a valid safety
          authorisation.
        </footer>
      </article>
    </div>
  )
}
