import { useState } from 'react'
import { Check, CircleCheck, LoaderCircle } from 'lucide-react'
import type { SparePart, VendorVerification, WorkPermit } from '../../../types'
import { Modal } from '../../../components/ui/Modal'
import { Button } from '../../../components/ui/Button'
import { Field, Textarea } from '../../../components/ui/Field'
import { SignaturePad } from '../../../components/ui/SignaturePad'
import { SparePartsEditor, sparePartErrors } from '../../../components/permit/SparePartsEditor'
import { checkChecklist, checklistSummary, proofRules, verificationProblem } from '../../../store/lifecycle'
import { useStore } from '../../../store/useStore'
import { useLookups } from '../../../store/lookups'
import { VendorVerificationEditor } from '../../../components/permit/VendorVerification'
import { deleteFile, putFile } from '../../../lib/files'
import { useFileTracker } from '../../../lib/useFileTracker'
import { PROFILE_BY_ID } from '../../../data/profiles'
import { useRunAction } from '../useRunAction'
import { HelpdeskBar } from '../../../components/permit/HelpdeskTicket'
import { ticketsByItem } from '../../../store/helpdesk'
import { ChecklistItems, problemMap, scrollToFirstProblem, type Answers } from './ChecklistItems'
import { ErrorBox } from './shared'

/**
 * "Perform Work Checklist": checklist, remarks, spare parts, then either vendor verification
 * (vendor photo + ID card photo + other photos; proposed, default) or the mandatory signature (Helix guide).
 */
export function WorkChecklistModal({ permit, onClose }: { permit: WorkPermit; onClose: () => void }) {
  const run = useRunAction(permit.id)
  const files = useFileTracker()
  // After a Reopen the previous answers and parts are the starting point.
  const [answers, setAnswers] = useState<Answers>(() => structuredClone(permit.work?.answers ?? {}))
  const [parts, setParts] = useState<SparePart[]>(() => structuredClone(permit.spareParts))
  const [partErrors, setPartErrors] = useState<Record<string, string>>({})
  const [problems, setProblems] = useState<Record<string, string>>({})
  const usePhotos = useStore((s) => s.settings.features.vendorPhotos)
  const photosRequired = useStore((s) => s.settings.features.vendorPhotosRequired)
  const proof = proofRules(useStore((s) => s.settings))
  const helpdeskOn = useStore((s) => s.settings.features.helpdeskTickets)
  const [verification, setVerification] = useState<VendorVerification>(() =>
    permit.work?.verification ? structuredClone(permit.work.verification) : { personName: permit.vendorContact, idType: '', idNumber: '', photos: [] },
  )
  const [signature, setSignature] = useState<string | null>(null)
  const [sigMissing, setSigMissing] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const reviewer = PROFILE_BY_ID[permit.actors.reviewer]
  const L = useLookups()

  // A "Remarks" text item in the template doubles as the remarks field; otherwise show a separate one.
  const remarksItem = permit.workChecklist.items.find((i) => i.answerType === 'text' && /remark/i.test(i.question))
  const [extraRemarks, setExtraRemarks] = useState(permit.work?.remarks ?? '')
  const remarks = remarksItem ? answers[remarksItem.id]?.value ?? '' : extraRemarks

  const cancel = () => {
    if (busy) return
    files.discard()
    onClose()
  }

  const submit = async () => {
    const found = checkChecklist(permit.workChecklist, answers, { proofForCritical: proof.criticalRequired })
    const pErr = sparePartErrors(parts)
    setPartErrors(pErr)
    const vProblem = usePhotos ? verificationProblem(verification, photosRequired) : null
    const sigProblem = !usePhotos && !signature
    setSigMissing(true)
    if (found.length || vProblem || sigProblem || Object.keys(pErr).length) {
      setProblems(problemMap(found))
      setError(
        [
          found.length ? checklistSummary(found) : '',
          Object.keys(pErr).length ? 'Check the spare parts rows.' : '',
          sigProblem ? 'Signature is mandatory.' : '',
          vProblem ?? '',
        ]
          .filter(Boolean)
          .join(' '),
      )
      if (found.length) scrollToFirstProblem(found)
      return
    }
    setBusy(true)
    let fileId = ''
    if (!usePhotos && signature) {
      try {
        fileId = await putFile(signature)
      } catch (e) {
        setBusy(false)
        return setError('Could not save the signature: ' + String(e))
      }
    }
    const spareParts = parts.map((p) => ({ ...p, part: p.part.trim() }))
    const res = run('submitWork', { work: usePhotos ? { answers, remarks, verification, spareParts } : { answers, remarks, signatureFileId: fileId, spareParts } })
    setBusy(false)
    if (!res.ok) {
      if (fileId) deleteFile(fileId) // keep any photos: the modal stays open for correction
      setProblems(problemMap(res.problems))
      return setError(res.error)
    }
    files.discard([...Object.values(answers).flatMap((a) => [a.value, ...(a.photos ?? [])]), ...(usePhotos ? verification.photos.map((p) => p.fileId) : [])])
    onClose()
  }

  return (
    <Modal
      open
      onClose={cancel}
      title="Work Checklist"
      icon={<CircleCheck size={22} />}
      size="lg"
      mobileFull
      footer={
        <div className="flex w-full flex-col items-center gap-3">
          <HelpdeskBar permit={permit} checklist="work" answers={answers} />
          <div className="text-center">
            <div className="text-[0.9375rem] font-semibold text-ink sm:text-[1rem]">Are you sure to submit the Work Checklist? (On behalf of Vendor)</div>
            <div className="mt-1 text-[0.75rem] text-muted">
              NB: After submitting, {reviewer.name} ({reviewer.shortRole}) will receive an email to review and close the permit.
            </div>
          </div>
          <div className="flex w-full justify-end gap-3">
            <Button variant="secondary" size="sm" onClick={cancel} disabled={busy} className="flex-1 sm:flex-none">
              Cancel
            </Button>
            <Button size="sm" icon={busy ? <LoaderCircle size={16} className="animate-spin" /> : <Check size={16} />} onClick={submit} disabled={busy} className="flex-1 sm:flex-none">
              {busy ? 'Submitting…' : 'Submit'}
            </Button>
          </div>
        </div>
      }
    >
      <div className="mb-2 text-[0.875rem] text-muted">
        {permit.workChecklist.name} · {permit.reference}
      </div>
      <ChecklistItems
        items={permit.workChecklist.items}
        answers={answers}
        problems={problems}
        onFileStored={files.track}
        proof={proof}
        helpdesk={{ enabled: helpdeskOn, tickets: ticketsByItem(permit, 'work') }}
        onChange={(a) => {
          setAnswers(a)
          setError('')
          setProblems({})
        }}
      />
      {!remarksItem && (
        <Field label="Remarks" className="mt-4">
          <Textarea rows={2} value={extraRemarks} onChange={(e) => setExtraRemarks(e.target.value)} />
        </Field>
      )}

      <section className="mt-6">
        <h4 className="mb-2 text-[0.9375rem] font-semibold text-ink">Spare Parts</h4>
        <SparePartsEditor
          rows={parts}
          errors={partErrors}
          onChange={(r) => {
            setParts(r)
            setPartErrors({})
            setError('')
          }}
        />
      </section>

      {usePhotos ? (
        <section className="mt-6">
          <h4 className="mb-1 text-[0.9375rem] font-semibold text-ink">Vendor verification</h4>
          <p className="mb-3 text-[0.8125rem] text-muted">
            Photograph the vendor's person and their ID card so the reviewer can verify who did the work.
            {!photosRequired && ' Photos are optional in this demo; use "Use sample photo" if no camera is at hand.'}
          </p>
          <VendorVerificationEditor
            value={verification}
            tried={sigMissing}
            photosRequired={photosRequired}
            companyName={L.vendor(permit.vendorId)?.name ?? 'Vendor'}
            onStored={files.track}
            onChange={(v) => {
              setVerification(v)
              setError('')
            }}
          />
        </section>
      ) : (
      <section className="mt-6">
        <div className="mb-2 text-center text-[1rem] text-ink">
          Signature <span className="text-[#E53935]">*</span>
        </div>
        <SignaturePad
          invalid={sigMissing && !signature}
          onChange={(s) => {
            setSignature(s)
            if (s) {
              setSigMissing(false)
              setError('')
            }
          }}
        />
        {sigMissing && !signature && <div className="mt-1 text-center text-[0.8125rem] text-[#D32F2F]">Signature is mandatory</div>}
      </section>
      )}
      <div className="mt-4">
        <ErrorBox>{error}</ErrorBox>
      </div>
    </Modal>
  )
}
