import { LoaderCircle } from 'lucide-react'
import type { ChecklistResponse, ChecklistSnapshot, WorkPermit, WorkResponse } from '../../../types'
import { EmptyState } from '../../../components/ui/misc'
import { fmtDateTime } from '../../../lib/time'
import { VendorVerificationView } from '../../../components/permit/VendorVerification'
import { useFile } from '../../../lib/useFile'
import { proofCount, waitingText } from '../../../store/lifecycle'
import { ticketsByItem } from '../../../store/helpdesk'
import { CriticalTag } from '../modals/shared'
import { PhotoThumb } from '../../../components/permit/Photo'
import { HelpdeskBar, TicketChip } from '../../../components/permit/HelpdeskTicket'
import type { HelpdeskTicket } from '../../../types'

function Answer({ type, value, question }: { type: string; value?: string; question: string }) {
  if (!value) return <span className="text-muted">-</span>
  if (type === 'yesno') return <span className={`font-semibold ${value === 'Yes' ? 'text-[#2E7D32]' : 'text-[#C62828]'}`}>{value}</span>
  if (type === 'photo') return <PhotoThumb fileId={value} size={72} label={question} />
  return <span>{value}</span>
}

function AnswersTable({ snapshot, response, tickets = {} }: { snapshot: ChecklistSnapshot; response: ChecklistResponse; tickets?: Record<string, HelpdeskTicket> }) {
  return (
    <div className="wp-scroll overflow-x-auto rounded-xl border border-line">
      <table className="w-full text-left text-[0.9375rem]">
        <thead className="bg-lavender">
          <tr>
            <th className="w-12 px-4 py-3 font-bold">#</th>
            <th className="px-4 py-3 font-bold">Checklist Item</th>
            <th className="px-4 py-3 font-bold">Answer</th>
            <th className="px-4 py-3 font-bold">Comment</th>
          </tr>
        </thead>
        <tbody>
          {[...snapshot.items]
            .sort((a, b) => a.order - b.order)
            .map((it, i) => (
              <tr key={it.id} className="border-t border-line align-top">
                <td className="px-4 py-3 text-muted">{i + 1}</td>
                <td className="min-w-[17.5rem] px-4 py-3">
                  {it.question}
                  {it.critical && <CriticalTag />}
                </td>
                <td className="min-w-[8.75rem] px-4 py-3">
                  <Answer type={it.answerType} value={response.answers[it.id]?.value} question={it.question} />
                  {tickets[it.id] && (
                    <div className="mt-1.5">
                      <TicketChip ticket={tickets[it.id]} />
                    </div>
                  )}
                  {(response.answers[it.id]?.photos?.length ?? 0) > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2" aria-label="Proof photos">
                      {response.answers[it.id]!.photos!.map((f, n) => (
                        <PhotoThumb key={f} fileId={f} size={56} label={`Proof photo ${n + 1}: ${it.question}`} />
                      ))}
                    </div>
                  )}
                </td>
                <td className="min-w-[11.25rem] px-4 py-3 text-muted">{response.answers[it.id]?.comment || '-'}</td>
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  )
}

function SignatureImage({ fileId }: { fileId: string }) {
  const { loading, url, missing } = useFile(fileId)
  if (loading) return <LoaderCircle className="animate-spin text-navy" />
  if (missing || !url) return <span className="text-[0.875rem] text-muted">Signature file not available in this browser.</span>
  return <img src={url} alt="Signature" className="h-[6.875rem] max-w-full rounded-lg border border-line bg-white object-contain p-2" />
}

export function ChecklistTab({ permit, kind }: { permit: WorkPermit; kind: 'readiness' | 'work' }) {
  const snapshot = kind === 'readiness' ? permit.readinessChecklist : permit.workChecklist
  const response: ChecklistResponse | WorkResponse | undefined = kind === 'readiness' ? permit.readiness : permit.work

  if (!response)
    return (
      <EmptyState title={`${snapshot.name} not submitted yet`}>
        {['Closed', 'Rejected', 'Cancelled', 'Expired'].includes(permit.status) ? `The permit is ${permit.status}.` : waitingText(permit)}
        <div className="mt-2">{snapshot.items.length} items · {snapshot.items.filter((i) => i.critical).length} critical</div>
      </EmptyState>
    )

  const work = kind === 'work' ? (response as WorkResponse) : undefined
  const sentBackAfter = kind === 'readiness' && permit.status === 'Approved'

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-[1.125rem] font-semibold text-ink">{snapshot.name}</h3>
        <div className="text-[0.875rem] text-muted">
          Submitted by <span className="text-ink">{response.byName}</span> (on behalf of vendor) on {fmtDateTime(response.at)}
          {response.reconfirmedBy && (
            <>
              {' '}
              · Re-confirmed by <span className="text-ink">{response.reconfirmedBy}</span> on {fmtDateTime(response.reconfirmedAt)}
            </>
          )}
          {proofCount(response.answers) > 0 && (
            <>
              {' '}
              · <span className="text-ink">{proofCount(response.answers)}</span> proof photo{proofCount(response.answers) === 1 ? '' : 's'}
            </>
          )}
        </div>
      </div>
      {sentBackAfter && (
        <div className="rounded-lg border border-[#f3d18a] bg-[#FFF8E6] px-4 py-2.5 text-[0.875rem] text-[#6b4d00]">
          The issuer sent this checklist back. The answers below are the previous submission; it must be prepared again.
        </div>
      )}
      <HelpdeskBar permit={permit} checklist={kind} answers={response.answers} />
      <AnswersTable snapshot={snapshot} response={response} tickets={ticketsByItem(permit, kind)} />
      {work && (
        <div className="grid gap-4 md:grid-cols-2">
          {!snapshot.items.some((i) => i.answerType === 'text' && /remark/i.test(i.question)) && (
            <div className="rounded-xl border border-line p-4">
              <div className="text-[0.8125rem] text-muted">Remarks</div>
              <div className="mt-1 text-[0.9375rem]">{work.remarks || '-'}</div>
            </div>
          )}
          {work.signatureFileId && (
            <div className="rounded-xl border border-line p-4">
              <div className="mb-2 text-[0.8125rem] text-muted">Signature (on behalf of vendor)</div>
              <SignatureImage fileId={work.signatureFileId} />
            </div>
          )}
          {work.verification && (
            <div className="rounded-xl border border-line p-4 md:col-span-2">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[0.9375rem] font-semibold text-ink">Vendor verification</span>
                {permit.vendorChecked ? (
                  <span className="rounded-full bg-[#E8F5E9] px-2.5 py-0.5 text-[0.75rem] font-semibold text-[#1B5E20]">
                    Checked by {permit.vendorChecked.by}, {fmtDateTime(permit.vendorChecked.at)}
                  </span>
                ) : (
                  <span className="rounded-full bg-[#FFF3E0] px-2.5 py-0.5 text-[0.75rem] font-semibold text-[#9a4a00]">Not yet checked by the reviewer</span>
                )}
              </div>
              <VendorVerificationView v={work.verification} />
            </div>
          )}
        </div>
      )}
    </div>
  )
}
