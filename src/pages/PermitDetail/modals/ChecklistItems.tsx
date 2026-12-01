import { useState } from 'react'
import { Camera, CircleCheck, MessageSquare } from 'lucide-react'
import type { ChecklistAnswer, ChecklistItem, HelpdeskTicket } from '../../../types'
import { HelpdeskTag, TicketChip } from '../../../components/permit/HelpdeskTicket'
import { Input } from '../../../components/ui/Field'
import { CriticalTag, YesNo } from './shared'
import { PhotoAnswer, ProofPhotos } from '../../../components/permit/Photo'
import { MAX_PROOF_PHOTOS } from '../../../store/lifecycle'

export type Answers = Record<string, ChecklistAnswer>

/** Editable checklist rows: question, Critical tag, answer control, optional comment and proof photos. */
export function ChecklistItems({
  items,
  answers,
  onChange,
  problems,
  onFileStored,
  proof = { enabled: false, criticalRequired: false },
  helpdesk,
}: {
  items: ChecklistItem[]
  answers: Answers
  onChange: (a: Answers) => void
  /** itemId -> message from the last submit attempt */
  problems: Record<string, string>
  onFileStored?: (fileId: string) => void
  /** Proof photos per item (Setup › Field Configuration) */
  proof?: { enabled: boolean; criticalRequired: boolean }
  /** Facility items answered No raise a Helpdesk ticket */
  helpdesk?: { enabled: boolean; tickets: Record<string, HelpdeskTicket>; onNo: (item: ChecklistItem) => void }
}) {
  const [openComments, setOpenComments] = useState<Set<string>>(() => new Set(items.filter((i) => answers[i.id]?.comment).map((i) => i.id)))
  const setValue = (id: string, value: string) => onChange({ ...answers, [id]: { ...answers[id], value } })
  const setComment = (id: string, comment: string) => onChange({ ...answers, [id]: { ...answers[id], value: answers[id]?.value ?? '', comment } })
  const setPhotos = (id: string, photos: string[]) => onChange({ ...answers, [id]: { ...answers[id], value: answers[id]?.value ?? '', photos } })
  const needsProof = (item: ChecklistItem) => proof.criticalRequired && item.critical && item.answerType !== 'photo'
  const [openPhotos, setOpenPhotos] = useState<Set<string>>(
    () => new Set(items.filter((i) => (answers[i.id]?.photos?.length ?? 0) > 0 || needsProof(i)).map((i) => i.id)),
  )
  const toggle = (set: typeof setOpenPhotos, id: string) =>
    set((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })

  return (
    <>
      {proof.enabled && (
        <p className="mb-1 flex items-center gap-1.5 text-[0.8125rem] text-muted">
          <Camera size={14} className="shrink-0 text-navy" />
          {proof.criticalRequired
            ? 'Critical items need a proof photo. Use the camera button on any item to add up to 3 photos.'
            : 'Add proof photos with the camera button on any item (optional, up to 3 per item).'}
        </p>
      )}
      <ol className="divide-y divide-line">
        {[...items]
          .sort((a, b) => a.order - b.order)
          .map((item, idx) => {
            const a = answers[item.id]
            const v = a?.value ?? ''
            const answered = v.trim() !== ''
            const liveCritical = item.critical && item.answerType === 'yesno' && v === 'No'
            const problem = problems[item.id]
            const commentOpen = openComments.has(item.id)
            const photosOpen = openPhotos.has(item.id)
            const photoCount = a?.photos?.length ?? 0
            return (
              <li key={item.id} data-item-id={item.id} className={`py-4 ${problem || liveCritical ? '-mx-3 rounded-lg bg-[#fff5f5] px-3' : ''}`}>
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 w-6 shrink-0 text-[0.875rem] text-muted">{idx + 1}.</span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[0.9375rem] text-ink">
                      {item.question}
                      {item.mandatory && <span className="ml-1 text-[#E53935]">*</span>}
                      {item.critical && <CriticalTag />}
                      {helpdesk?.enabled && item.helpdesk && <HelpdeskTag />}
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center gap-3">
                      {item.answerType === 'yesno' && (
                        <YesNo
                          name={item.question}
                          value={v}
                          onChange={(x) => {
                            setValue(item.id, x)
                            if (x === 'No' && v !== 'No' && helpdesk?.enabled && item.helpdesk) helpdesk.onNo(item)
                          }}
                        />
                      )}
                      {item.answerType === 'text' && (
                        <Input className="max-w-[32.5rem]" value={v} maxLength={300} onChange={(e) => setValue(item.id, e.target.value)} placeholder="Type your answer" invalid={!!problem} />
                      )}
                      {item.answerType === 'number' && (
                        <Input className="max-w-[12.5rem]" inputMode="decimal" value={v} onChange={(e) => setValue(item.id, e.target.value)} placeholder="0" invalid={!!problem} />
                      )}
                      {item.answerType === 'photo' && <PhotoAnswer value={v} onChange={(id) => setValue(item.id, id)} onStored={onFileStored} invalid={!!problem} />}
                      <button
                        type="button"
                        aria-label="Add comment"
                        title="Add comment"
                        onClick={() => toggle(setOpenComments, item.id)}
                        className={`rounded-md border p-2 ${commentOpen || a?.comment ? 'border-navy bg-lavender text-navy' : 'border-[#c9cae3] text-muted hover:text-navy'}`}
                      >
                        <MessageSquare size={16} />
                      </button>
                      {proof.enabled && item.answerType !== 'photo' && (
                        <button
                          type="button"
                          aria-label="Add proof photo"
                          aria-expanded={photosOpen}
                          title="Add proof photo"
                          onClick={() => toggle(setOpenPhotos, item.id)}
                          className={`relative rounded-md border p-2 ${photosOpen || photoCount ? 'border-navy bg-lavender text-navy' : 'border-[#c9cae3] text-muted hover:text-navy'}`}
                        >
                          <Camera size={16} />
                          {photoCount > 0 && (
                            <span className="absolute -right-2 -top-2 flex h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full bg-navy px-1 text-[0.6875rem] font-semibold text-white">
                              {photoCount}
                            </span>
                          )}
                        </button>
                      )}
                    </div>
                    {commentOpen && (
                      <Input className="mt-2.5 h-[2.5rem] max-w-[32.5rem]" value={a?.comment ?? ''} maxLength={200} onChange={(e) => setComment(item.id, e.target.value)} placeholder="Comment (optional)" />
                    )}
                    {proof.enabled && item.answerType !== 'photo' && photosOpen && (
                      <div className="mt-2.5">
                        <div className="mb-1.5 text-[0.8125rem] text-muted">
                          Proof photo{needsProof(item) ? <span className="ml-1 font-semibold text-[#C62828]">required for this critical item</span> : ' (optional)'}
                        </div>
                        <ProofPhotos
                          value={a?.photos ?? []}
                          onChange={(ids) => setPhotos(item.id, ids)}
                          onStored={onFileStored}
                          max={MAX_PROOF_PHOTOS}
                          question={item.question}
                          invalid={!!problem && needsProof(item) && !photoCount}
                        />
                      </div>
                    )}
                    {helpdesk?.tickets[item.id] && (
                      <div className="mt-2">
                        <TicketChip ticket={helpdesk.tickets[item.id]} />
                      </div>
                    )}
                    {liveCritical && !problem && (
                      <div className="mt-2 text-[0.8125rem] font-semibold text-[#C62828]">Critical item answered No. The checklist cannot be submitted until this is resolved.</div>
                    )}
                    {problem && <div className="mt-2 text-[0.8125rem] font-semibold text-[#C62828]">{problem}</div>}
                  </div>
                  <CircleCheck size={18} className={`mt-0.5 shrink-0 ${answered && !liveCritical ? 'text-[#2E9E44]' : 'text-[#d7d7e0]'}`} />
                </div>
              </li>
            )
          })}
      </ol>
    </>
  )
}

/** Scroll the first flagged checklist row into view (inside the modal body). */
export function scrollToFirstProblem(problems: { itemId: string }[]) {
  const id = problems[0]?.itemId
  if (!id) return
  requestAnimationFrame(() => document.querySelector(`[data-item-id="${id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
}

/** Map problems array to a lookup by item id. */
export const problemMap = (problems?: { itemId: string; message: string }[]) => Object.fromEntries((problems ?? []).map((p) => [p.itemId, p.message]))
