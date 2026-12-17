import { useState } from 'react'
import { CircleCheck, Check } from 'lucide-react'
import type { WorkPermit } from '../../../types'
import { Modal } from '../../../components/ui/Modal'
import { Button } from '../../../components/ui/Button'
import { Field, Textarea } from '../../../components/ui/Field'
import { checkChecklist, checklistSummary, proofRules } from '../../../store/lifecycle'
import { useStore } from '../../../store/useStore'
import { PROFILE_BY_ID } from '../../../data/profiles'
import { useFileTracker } from '../../../lib/useFileTracker'
import { useRunAction } from '../useRunAction'
import { HelpdeskBar } from '../../../components/permit/HelpdeskTicket'
import { ticketsByItem } from '../../../store/helpdesk'
import { ChecklistItems, problemMap, scrollToFirstProblem, type Answers } from './ChecklistItems'
import { ErrorBox } from './shared'

/** Readiness checklist: "Prepare Checklist" (on behalf of vendor) and re-confirmation on Resume. */
export function ChecklistModal({ permit, mode, onClose }: { permit: WorkPermit; mode: 'prepare' | 'resume'; onClose: () => void }) {
  const run = useRunAction(permit.id)
  const files = useFileTracker()
  const proof = proofRules(useStore((s) => s.settings))
  const helpdeskOn = useStore((s) => s.settings.features.helpdeskTickets)
  // Resume must be a genuine re-check after a safety stop, so it starts blank.
  // Re-preparing after a send-back starts from the previous answers.
  const [answers, setAnswers] = useState<Answers>(() => (mode === 'resume' ? {} : structuredClone(permit.readiness?.answers ?? {})))
  const [problems, setProblems] = useState<Record<string, string>>({})
  const [error, setError] = useState('')
  const [comment, setComment] = useState('')
  const issuer = PROFILE_BY_ID[permit.actors.issuer]
  const items = permit.readinessChecklist.items
  const answeredCount = items.filter((i) => (answers[i.id]?.value ?? '').trim()).length

  const cancel = () => {
    files.discard()
    onClose()
  }

  const submit = () => {
    const found = checkChecklist(permit.readinessChecklist, answers, { proofForCritical: proof.criticalRequired })
    if (found.length) {
      setProblems(problemMap(found))
      const crit = found.find((p) => p.critical)
      setError(checklistSummary(found))
      scrollToFirstProblem(crit ? [crit] : found)
      return
    }
    const res = run(mode, { answers, comment })
    if (!res.ok) {
      setProblems(problemMap(res.problems))
      return setError(res.error)
    }
    files.discard(Object.values(answers).flatMap((a) => [a.value, ...(a.photos ?? [])]))
    onClose()
  }

  return (
    <Modal
      open
      onClose={cancel}
      title={mode === 'prepare' ? 'Readiness Checklist' : 'Resume: Re-confirm Readiness'}
      icon={<CircleCheck size={22} />}
      size="lg"
      mobileFull
      footer={
        <div className="flex w-full flex-col items-center gap-3">
          <HelpdeskBar permit={permit} checklist="readiness" answers={answers} />
          <div className="text-center">
            <div className="text-[0.9375rem] font-semibold text-ink sm:text-[1rem]">
              {mode === 'prepare'
                ? 'Are you sure to submit the Readiness Checklist? (On behalf of Vendor)'
                : `Re-confirm the readiness checklist and resume the permit (back to ${permit.previousStatus ?? 'its previous status'})?`}
            </div>
            <div className="mt-1 text-[0.75rem] text-muted">
              {mode === 'prepare'
                ? `NB: After preparing, ${issuer.name} (${issuer.shortRole}) will receive an email to issue the permit.`
                : 'NB: Work may continue only after every critical item is confirmed again.'}
            </div>
          </div>
          <div className="flex w-full justify-end gap-3">
            <Button variant="secondary" size="sm" onClick={cancel} className="flex-1 sm:flex-none">
              Cancel
            </Button>
            <Button size="sm" icon={<Check size={16} />} onClick={submit} className="flex-1 sm:flex-none">
              {mode === 'prepare' ? 'Submit' : 'Resume'}
            </Button>
          </div>
        </div>
      }
    >
      {mode === 'resume' && (
        <div className="mb-3 rounded-lg border border-[#ffd8b0] bg-[#FFF3E0] px-4 py-2.5 text-[0.875rem] text-[#9a4a00]">
          Work was suspended. Check every item on site again before resuming; previous answers are not carried over.
        </div>
      )}
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[0.875rem] text-muted">
        <span>
          {permit.readinessChecklist.name} · {permit.reference}
        </span>
        <span className="rounded-full bg-lavender px-2.5 py-0.5 text-[0.8125rem] text-navy">
          {answeredCount}/{items.length} answered · {items.filter((i) => i.critical).length} critical
        </span>
      </div>
      <ChecklistItems
        items={items}
        answers={answers}
        problems={problems}
        onFileStored={files.track}
        proof={proof}
        helpdesk={{ enabled: helpdeskOn, tickets: ticketsByItem(permit, 'readiness') }}
        onChange={(a) => {
          setAnswers(a)
          setError('')
          setProblems({})
        }}
      />
      {mode === 'resume' && (
        <Field label="Comment (optional)" className="mt-4">
          <Textarea rows={2} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="e.g. Wind speed back within limits" />
        </Field>
      )}
      <div className="mt-4">
        <ErrorBox>{error}</ErrorBox>
      </div>
    </Modal>
  )
}
