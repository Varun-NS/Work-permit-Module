import type { ReactNode } from 'react'
import type { WorkPermit } from '../../../types'
import { InfoItem } from '../../../components/ui/Field'
import { useLookups } from '../../../store/lookups'
import { useStore } from '../../../store/useStore'
import { PROFILE_BY_ID } from '../../../data/profiles'
import { fmtDateTime, fmtDuration } from '../../../lib/time'
import { Ticket } from 'lucide-react'
import { IssueList } from '../../../components/permit/HelpdeskTicket'
import { ticketCategories } from '../../../store/helpdesk'

function InfoCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-line bg-white p-5">
      <h3 className="mb-4 border-b border-line pb-2 text-[0.8125rem] font-bold uppercase tracking-wide text-[#555]">{title}</h3>
      <div className="grid grid-cols-2 gap-x-5 gap-y-4">{children}</div>
    </section>
  )
}

const Wide = ({ children }: { children: ReactNode }) => <div className="col-span-2">{children}</div>
const person = (id: keyof typeof PROFILE_BY_ID) => `${PROFILE_BY_ID[id].name} (${PROFILE_BY_ID[id].shortRole})`

export function OverviewTab({ permit: p }: { permit: WorkPermit }) {
  const L = useLookups()
  const settings = useStore((s) => s.settings)
  const vendor = L.vendor(p.vendorId)
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <InfoCard title="Work Permit Information">
        <InfoItem label="Type of Work" value={L.typeOfWork(p.typeOfWorkId)?.name} />
        <InfoItem label="Type of Request" value={<span className={p.typeOfRequest === 'Emergency' ? 'text-[#C62828]' : ''}>{p.typeOfRequest}</span>} />
        <InfoItem label="Nature of Work" value={`Permit for ${L.permitType(p.permitTypeId)?.name ?? '-'}`} />
        <InfoItem label={p.assetType === 'Equipment' ? 'Equipment' : 'Type'} value={p.assetType === 'Equipment' ? L.asset(p.assetId)?.name : 'Space'} />
        <Wide>
          <InfoItem label="Work Location" value={L.workLocation(p.locationId)} />
        </Wide>
        <Wide>
          <InfoItem label="Title" value={p.title} />
        </Wide>
        <Wide>
          <InfoItem label="Description" value={<span className="whitespace-pre-line font-normal">{p.description}</span>} />
        </Wide>
        <InfoItem
          label="Requestee"
          value={
            p.requestee === 'Other' ? (
              <>
                {p.requesteeName}
                <span className="block text-[0.8125rem] font-normal text-muted">{[p.requesteeMobile, p.requesteeEmail].filter(Boolean).join(' · ')}</span>
              </>
            ) : (
              'Self'
            )
          }
        />
        <InfoItem label="Created On" value={fmtDateTime(p.createdAt)} />
        {settings.showPoReference && p.poReference && <InfoItem label="PO Reference" value={p.poReference} />}
        <InfoItem label="Checklists" value={`${p.readinessChecklist.name}; ${p.workChecklist.name}`} />
        {settings.showEhsInfo && p.hazards && (
          <Wide>
            <InfoItem label="Hazards and Precautions" value={p.hazards} />
          </Wide>
        )}
      </InfoCard>

      <InfoCard title="Vendor Information">
        <Wide>
          <InfoItem label="Vendor" value={vendor?.name} />
        </Wide>
        <InfoItem label="Contact Person" value={p.vendorContact} />
        <InfoItem label="Contact Mobile" value={p.vendorMobile} />
        <InfoItem label="No. of Workers" value={p.workers} />
      </InfoCard>

      <InfoCard title="Maintenance Information">
        <InfoItem label="Planned Start Time" value={fmtDateTime(p.plannedStart)} />
        <InfoItem label="Planned End Time" value={fmtDateTime(p.plannedEnd)} />
        <InfoItem label="Planned Duration" value={fmtDuration(p.plannedEnd - p.plannedStart)} />
        <div />
        {/* Actual times appear once work has started */}
        {p.actualStart && (
          <>
            <InfoItem label="Actual Start Time" value={fmtDateTime(p.actualStart)} />
            <InfoItem label="Actual End Time" value={p.actualEnd ? fmtDateTime(p.actualEnd) : 'Work in progress'} />
            {p.actualEnd && <InfoItem label="Actual Duration" value={fmtDuration(p.actualEnd - p.actualStart)} />}
          </>
        )}
        {p.extensions.length > 0 && (
        <Wide>
          <InfoItem
            label={`Extensions (${p.extensions.length})`}
            value={
              (
                <ul className="space-y-1 font-normal">
                  {p.extensions.map((e, i) => (
                    <li key={i} className="text-[0.875rem]">
                      {i + 1}. {e.type}: end {fmtDateTime(e.oldEnd)} → {fmtDateTime(e.newEnd)}
                      <span className="text-muted">
                        {' '}
                        · {e.approvedBy ? `requested by ${e.byName}, approved by ${e.approvedBy}` : `by ${e.byName}`}, {fmtDateTime(e.at)}
                      </span>
                    </li>
                  ))}
                </ul>
              )
            }
          />
        </Wide>
        )}
        <InfoItem label="Approver" value={person(p.actors.approver)} />
        <InfoItem label="Issuer" value={person(p.actors.issuer)} />
        <InfoItem label="Validator" value={person(p.actors.validator)} />
        <InfoItem label="Reviewer" value={person(p.actors.reviewer)} />
        {p.fireWatchRequired && (
          <Wide>
            <InfoItem label="Fire Watch" value={p.fireWatch ? `${p.fireWatch.by}, completed ${fmtDateTime(p.fireWatch.at)}` : 'Required at closure'} />
          </Wide>
        )}
      </InfoCard>

      {(p.helpdeskTickets?.length ?? 0) > 0 && (
        <section className="rounded-xl border border-line bg-white p-5 lg:col-span-3" aria-label="Helpdesk tickets">
          <h3 className="mb-3 flex items-center gap-2 border-b border-line pb-2 text-[0.8125rem] font-bold uppercase tracking-wide text-[#555]">
            <Ticket size={15} className="text-[#1565C0]" /> Helpdesk Tickets ({p.helpdeskTickets!.length})
          </h3>
          <p className="mb-3 text-[0.8125rem] text-muted">One ticket per checklist, listing the facility items answered No. The facility team handles them in Helpdesk.</p>
          <div className="wp-scroll overflow-x-auto">
            <table className="w-full text-left text-[0.875rem]">
              <thead className="bg-lavender">
                <tr>
                  {['Ticket', 'Items answered No', 'Category', 'Checklist', 'Raised', 'Status'].map((h) => (
                    <th key={h} className="whitespace-nowrap px-3 py-2 font-bold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {p.helpdeskTickets!.map((t) => (
                  <tr key={t.id} className="border-t border-line align-top">
                    <td className="whitespace-nowrap px-3 py-2 font-semibold text-[#1565C0]">{t.number}</td>
                    <td className="min-w-[15rem] px-3 py-2">
                      <IssueList ticket={t} />
                    </td>
                    <td className="px-3 py-2">{ticketCategories(t)}</td>
                    <td className="whitespace-nowrap px-3 py-2">{t.checklist === 'readiness' ? 'Readiness' : 'Work'}</td>
                    <td className="min-w-[11rem] px-3 py-2">
                      {t.raisedBy}
                      <div className="text-[0.8125rem] text-muted">{fmtDateTime(t.raisedAt)}</div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2">{t.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  )
}
