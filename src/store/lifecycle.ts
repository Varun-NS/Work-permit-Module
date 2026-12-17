/**
 * Work Permit lifecycle — the single state machine.
 *
 * Pure functions only (no React, no storage, no toasts). Every status change in the app,
 * including the sample-data generator, goes through `applyTransition` / `applySystemExpiry`,
 * so authorisation, validation and the audit log are enforced in one place.
 */
import type {
  ActorSlot,
  ChecklistAnswer,
  ChecklistSnapshot,
  Extension,
  FeatureKey,
  PermitStatus,
  ProfileId,
  Settings,
  SparePart,
  StatusLog,
  TypeOfRequest,
  VendorVerification,
  WorkPermit,
} from '../types'
import { PROFILE_BY_ID } from '../data/profiles'
import { TERMINAL_STATUSES } from '../lib/status'
import { fmtDateTime, HOUR, MIN } from '../lib/time'
import { uid } from '../lib/ids'
import { checkWorkWindow, startWorkBlock } from './workHours'

// ---------------------------------------------------------------------------
// Definitions
// ---------------------------------------------------------------------------

export type ActionKey =
  | 'edit'
  | 'approve'
  | 'reject'
  | 'sendBack'
  | 'prepare'
  | 'issue'
  | 'issuerSendBack'
  | 'validate'
  | 'validatorSendBack'
  | 'startWork'
  | 'submitWork'
  | 'close'
  | 'reopen'
  | 'suspend'
  | 'resume'
  | 'cancel'
  | 'extend'
  | 'requestExtension'
  | 'approveExtension'
  | 'rejectExtension'
  | 'withdrawExtension'

/** Which modal the UI opens for the action. */
export type ModalKind = 'edit' | 'confirm' | 'reason' | 'readiness' | 'work' | 'extend' | 'close' | 'resume' | 'extensionDecision'

/** Where the behaviour comes from: the Helix Sense guide, or our proposed addition. */
export type Source = 'documented' | 'proposed'

export interface ActionContext {
  now: number
  settings: Settings
}

export interface TransitionDef {
  key: ActionKey
  /** Menu label */
  label: string
  /** Log text */
  logAction: string
  from: PermitStatus[]
  actor: ActorSlot
  /** 'same' keeps status; 'previous' returns to previousStatus (resume). */
  to: PermitStatus | 'same' | 'previous'
  reason: 'required' | 'optional' | 'none'
  modal: ModalKind
  source: Source
  /** Feature switch that must be on for the action to exist. */
  feature?: FeatureKey
  /** Feature switch that removes the action when on (direct Extend disappears when extensions need approval). */
  hiddenWhen?: FeatureKey
  /** Actor decided by the permit itself (e.g. the approver named on an extension request). */
  actorOf?: (p: WorkPermit) => ActorSlot
  /** The action only exists while this holds (e.g. an extension request is waiting). */
  when?: (p: WorkPermit) => boolean
  /** Returns a message when the action is currently blocked (shown disabled with the message). */
  guard?: (p: WorkPermit, ctx: ActionContext) => string | null
  /** Text for the confirm modal. */
  confirmText?: string
}

export const SLOT_LABEL: Record<ActorSlot, string> = {
  requester: 'Requester',
  approver: 'Approver',
  issuer: 'Issuer',
  validator: 'Validator',
  reviewer: 'Reviewer',
}

const PRE_WORK: PermitStatus[] = ['Requested', 'Approved', 'Prepared', 'Issued', 'Validated']
/** Statuses in which the permit window can be extended. */
export const EXTENDABLE: PermitStatus[] = ['Approved', 'Prepared', 'Issued', 'Validated', 'Work In Progress']

const extensionLimit = (p: WorkPermit, settings: Settings) =>
  settings.features.extensionLimit && p.extensions.length >= settings.maxExtensions
    ? `Maximum of ${settings.maxExtensions} extension${settings.maxExtensions === 1 ? '' : 's'} reached.`
    : null

export const TRANSITIONS: TransitionDef[] = [
  {
    key: 'edit',
    label: 'Edit',
    logAction: 'Edited',
    from: ['Requested'],
    actor: 'requester',
    to: 'same',
    reason: 'none',
    modal: 'edit',
    source: 'documented',
  },
  {
    key: 'approve',
    label: 'Approve',
    logAction: 'Approved',
    from: ['Requested'],
    actor: 'approver',
    to: 'Approved',
    reason: 'optional',
    modal: 'confirm',
    source: 'documented',
    guard: (p) => (p.sentBack ? `Sent back to ${name(p.requesterId)}; waiting for the requester to edit and resubmit.` : null),
  },
  {
    key: 'reject',
    label: 'Reject',
    logAction: 'Rejected',
    from: ['Requested'],
    actor: 'approver',
    to: 'Rejected',
    reason: 'required',
    modal: 'reason',
    source: 'proposed',
    feature: 'reject',
  },
  {
    key: 'sendBack',
    label: 'Send Back',
    logAction: 'Sent back to requester',
    from: ['Requested'],
    actor: 'approver',
    to: 'same',
    reason: 'required',
    modal: 'reason',
    source: 'proposed',
    feature: 'sendBack',
    guard: (p) => (p.sentBack ? 'Already sent back; waiting for the requester to resubmit.' : null),
  },
  {
    key: 'prepare',
    label: 'Prepare Checklist',
    logAction: 'Readiness checklist prepared (on behalf of vendor)',
    from: ['Approved'],
    actor: 'requester',
    to: 'Prepared',
    reason: 'none',
    modal: 'readiness',
    source: 'documented',
  },
  {
    key: 'issue',
    label: 'Issue Permit',
    logAction: 'Permit issued',
    from: ['Prepared'],
    actor: 'issuer',
    to: 'Issued',
    reason: 'optional',
    modal: 'confirm',
    source: 'documented',
  },
  {
    key: 'issuerSendBack',
    label: 'Send Back to Approved',
    logAction: 'Sent back for readiness checklist',
    from: ['Prepared'],
    actor: 'issuer',
    to: 'Approved',
    reason: 'required',
    modal: 'reason',
    source: 'proposed',
    feature: 'sendBack',
  },
  {
    key: 'validate',
    label: 'Validate',
    logAction: 'Validated',
    from: ['Issued'],
    actor: 'validator',
    to: 'Validated',
    reason: 'optional',
    modal: 'confirm',
    source: 'documented',
    guard: (p, { now, settings }) => {
      if (!settings.features.validationWindow) return null
      const opens = p.plannedStart - settings.validationWindowMinutes * MIN
      if (now < opens) return `Validation opens at ${fmtDateTime(opens)} (${settings.validationWindowMinutes} min before planned start).`
      if (now > p.plannedEnd) return 'Planned end time has passed; the permit must be extended first.'
      return null
    },
  },
  {
    key: 'validatorSendBack',
    label: 'Send Back to Prepared',
    logAction: 'Validation sent back',
    from: ['Issued'],
    actor: 'validator',
    to: 'Prepared',
    reason: 'required',
    modal: 'reason',
    source: 'proposed',
    feature: 'sendBack',
  },
  {
    key: 'startWork',
    label: 'Start Work',
    logAction: 'Work started',
    from: ['Validated'],
    actor: 'requester',
    to: 'Work In Progress',
    reason: 'none',
    modal: 'confirm',
    source: 'documented',
    confirmText: 'Are you sure to start the work?',
    guard: (_p, { now, settings }) => startWorkBlock(now, settings),
  },
  {
    key: 'submitWork',
    label: 'Perform Work Checklist',
    logAction: 'Work checklist submitted (on behalf of vendor)',
    from: ['Work In Progress'],
    actor: 'requester',
    to: 'Pending Review',
    reason: 'none',
    modal: 'work',
    source: 'documented',
  },
  {
    key: 'close',
    label: 'Review & Close',
    logAction: 'Reviewed and closed',
    from: ['Pending Review'],
    actor: 'reviewer',
    to: 'Closed',
    reason: 'optional',
    modal: 'close',
    source: 'documented',
  },
  {
    key: 'reopen',
    label: 'Reopen',
    logAction: 'Reopened',
    from: ['Pending Review'],
    actor: 'reviewer',
    to: 'Work In Progress',
    reason: 'required',
    modal: 'reason',
    source: 'proposed',
    feature: 'reopen',
  },
  {
    key: 'suspend',
    label: 'Suspend',
    logAction: 'Suspended',
    from: ['Issued', 'Validated', 'Work In Progress'],
    actor: 'issuer',
    to: 'Suspended',
    reason: 'required',
    modal: 'reason',
    source: 'proposed',
    feature: 'suspendResume',
  },
  {
    key: 'resume',
    label: 'Resume',
    logAction: 'Resumed (readiness re-confirmed)',
    from: ['Suspended'],
    actor: 'issuer',
    to: 'previous',
    reason: 'optional',
    modal: 'resume',
    source: 'proposed',
    feature: 'suspendResume',
    guard: (p, { now, settings }) =>
      settings.features.autoExpiry && p.previousStatus !== 'Work In Progress' && now > p.plannedEnd
        ? 'Planned end time has passed; this permit can no longer be resumed.'
        : null,
  },
  {
    key: 'cancel',
    label: 'Cancel',
    logAction: 'Cancelled',
    from: PRE_WORK,
    actor: 'requester',
    to: 'Cancelled',
    reason: 'required',
    modal: 'reason',
    source: 'documented',
  },
  {
    key: 'extend',
    label: 'Extend',
    logAction: 'Extended',
    from: EXTENDABLE,
    actor: 'requester',
    to: 'same',
    reason: 'optional',
    modal: 'extend',
    source: 'documented',
    hiddenWhen: 'extensionApproval',
    guard: (p, { settings }) => extensionLimit(p, settings),
  },
  {
    key: 'requestExtension',
    label: 'Request Extension',
    logAction: 'Extension requested',
    from: EXTENDABLE,
    actor: 'requester',
    to: 'same',
    reason: 'required',
    modal: 'extend',
    source: 'proposed',
    feature: 'extensionApproval',
    guard: (p, { settings }) =>
      p.extensionRequest
        ? `A request is already waiting for ${name(actorFor(p, p.extensionRequest.approverSlot))} (${SLOT_LABEL[p.extensionRequest.approverSlot]}).`
        : extensionLimit(p, settings),
  },
  {
    key: 'withdrawExtension',
    label: 'Withdraw Extension Request',
    logAction: 'Extension request withdrawn',
    from: EXTENDABLE,
    actor: 'requester',
    to: 'same',
    reason: 'optional',
    modal: 'confirm',
    source: 'proposed',
    when: (p) => !!p.extensionRequest,
    confirmText: 'Withdraw the extension request? The permit keeps its current planned window.',
  },
  {
    key: 'approveExtension',
    label: 'Approve Extension',
    logAction: 'Extension approved',
    from: EXTENDABLE,
    actor: 'issuer',
    actorOf: (p) => p.extensionRequest?.approverSlot ?? 'issuer',
    to: 'same',
    reason: 'optional',
    modal: 'extensionDecision',
    source: 'proposed',
    when: (p) => !!p.extensionRequest,
    guard: (p, ctx) => (p.extensionRequest ? checkExtension(p, p.extensionRequest, ctx) : null),
  },
  {
    key: 'rejectExtension',
    label: 'Reject Extension',
    logAction: 'Extension rejected',
    from: EXTENDABLE,
    actor: 'issuer',
    actorOf: (p) => p.extensionRequest?.approverSlot ?? 'issuer',
    to: 'same',
    reason: 'required',
    modal: 'extensionDecision',
    source: 'proposed',
    when: (p) => !!p.extensionRequest,
  },
]

export const TRANSITION_BY_KEY = Object.fromEntries(TRANSITIONS.map((t) => [t.key, t])) as Record<ActionKey, TransitionDef>

// ---------------------------------------------------------------------------
// Who acts
// ---------------------------------------------------------------------------

const name = (id: ProfileId) => PROFILE_BY_ID[id]?.name ?? id

/** The actor slot for an action on this permit. */
export const slotOf = (def: TransitionDef, p: WorkPermit): ActorSlot => def.actorOf?.(p) ?? def.actor

export function actorFor(p: WorkPermit, slot: ActorSlot): ProfileId {
  return slot === 'requester' ? p.requesterId : p.actors[slot]
}

export function roleLabel(id: ProfileId, slot?: ActorSlot): string {
  const prof = PROFILE_BY_ID[id]
  if (!prof) return ''
  return slot ? `${prof.shortRole} (${SLOT_LABEL[slot]})` : prof.shortRole
}

/** Which actor slot is expected to act next at the current status (null when finished). */
export function nextSlot(p: WorkPermit): { slot: ActorSlot; todo: string } | null {
  if (p.extensionRequest && EXTENDABLE.includes(p.status)) return { slot: p.extensionRequest.approverSlot, todo: 'approve or reject the extension request' }
  switch (p.status) {
    case 'Requested':
      return p.sentBack ? { slot: 'requester', todo: 'edit and resubmit the permit' } : { slot: 'approver', todo: 'approve the permit' }
    case 'Approved':
      return { slot: 'requester', todo: 'prepare the readiness checklist' }
    case 'Prepared':
      return { slot: 'issuer', todo: 'issue the permit' }
    case 'Issued':
      return { slot: 'validator', todo: 'validate the permit' }
    case 'Validated':
      return { slot: 'requester', todo: 'start the work' }
    case 'Work In Progress':
      return { slot: 'requester', todo: 'submit the work checklist' }
    case 'Pending Review':
      return { slot: 'reviewer', todo: 'review and close the permit' }
    case 'Suspended':
      return { slot: 'issuer', todo: 'resume the permit' }
    default:
      return null
  }
}

export function nextActor(p: WorkPermit): ProfileId | null {
  const n = nextSlot(p)
  return n ? actorFor(p, n.slot) : null
}

/** Human sentence for the disabled Actions tooltip. */
export function waitingText(p: WorkPermit): string {
  const n = nextSlot(p)
  if (!n) return `This permit is ${p.status}. No further actions.`
  const id = actorFor(p, n.slot)
  return `Waiting for ${name(id)}, ${roleLabel(id, n.slot)}, to ${n.todo}.`
}

export interface AvailableAction {
  def: TransitionDef
  enabled: boolean
  blockedReason?: string
}

/** Actions the given profile may take on this permit right now (disabled ones carry a reason). */
export function availableActions(p: WorkPermit, profileId: ProfileId, ctx: ActionContext): AvailableAction[] {
  return TRANSITIONS.filter(
    (t) =>
      t.from.includes(p.status) &&
      (!t.feature || ctx.settings.features[t.feature]) &&
      !(t.hiddenWhen && ctx.settings.features[t.hiddenWhen]) &&
      (!t.when || t.when(p)) &&
      actorFor(p, slotOf(t, p)) === profileId,
  ).map((def) => {
    const blocked = def.guard?.(p, ctx) ?? null
    return { def, enabled: !blocked, blockedReason: blocked ?? undefined }
  })
}

/** Permits whose next step belongs to this profile. */
export function isWaitingFor(p: WorkPermit, profileId: ProfileId): boolean {
  return nextActor(p) === profileId
}

// ---------------------------------------------------------------------------
// Time rules
// ---------------------------------------------------------------------------

/** Statuses that expire automatically when the planned end passes. Work in progress never does. */
export function canAutoExpire(p: WorkPermit): boolean {
  if (['Requested', 'Approved', 'Prepared', 'Issued', 'Validated'].includes(p.status)) return true
  if (p.status === 'Suspended' && p.previousStatus !== 'Work In Progress') return true
  return false
}

/** Work is (or was, before suspension) in progress and the planned end has passed. */
export function isOverdue(p: WorkPermit, now: number): boolean {
  const working = p.status === 'Work In Progress' || (p.status === 'Suspended' && p.previousStatus === 'Work In Progress')
  return working && now > p.plannedEnd
}

/** Open permit whose planned end falls within the reminder window. */
export function isEndingSoon(p: WorkPermit, now: number, settings: Settings): boolean {
  if (TERMINAL_STATUSES.includes(p.status) || p.status === 'Pending Review') return false
  const left = p.plannedEnd - now
  return left > 0 && left <= settings.expiryReminderMinutes * MIN
}

// ---------------------------------------------------------------------------
// Checklist validation
// ---------------------------------------------------------------------------

export interface ChecklistProblem {
  itemId: string
  message: string
  critical?: boolean
  /** A critical item is answered but has no proof photo */
  proof?: boolean
}

/** One-line summary of checklist problems for the pop-up's error box. */
export function checklistSummary(found: ChecklistProblem[]): string {
  const crit = found.find((p) => p.critical)
  if (crit) return crit.message
  const n = found.length
  const proof = found.filter((p) => p.proof).length
  if (proof === n) return `${n} critical item${n === 1 ? ' needs' : 's need'} a proof photo.`
  if (proof === 0) return `${n} item${n === 1 ? ' needs' : 's need'} an answer.`
  return `${n} items need attention: ${n - proof} unanswered, ${proof} without a proof photo.`
}

/** Number of proof photos across a checklist's answers. */
export function proofCount(answers: Record<string, ChecklistAnswer>): number {
  return Object.values(answers).reduce((n, a) => n + (a.photos?.length ?? 0), 0)
}
/** "3 proof photos attached" for the status log, or '' when there are none. */
const proofNote = (answers: Record<string, ChecklistAnswer>) => {
  const n = proofCount(answers)
  return n ? `${n} proof photo${n === 1 ? '' : 's'} attached` : ''
}

/** Most proof photos one checklist item can carry. */
export const MAX_PROOF_PHOTOS = 3

/** Proof photo rules from the settings: whether photos can be added, and whether critical items need one. */
export function proofRules(s: Settings): { enabled: boolean; criticalRequired: boolean } {
  const enabled = s.features.checklistPhotos ?? true
  return { enabled, criticalRequired: enabled && !!s.features.checklistPhotosRequired }
}

export function checkChecklist(snapshot: ChecklistSnapshot, answers: Record<string, ChecklistAnswer>, opts: { proofForCritical?: boolean } = {}): ChecklistProblem[] {
  const problems: ChecklistProblem[] = []
  for (const item of [...snapshot.items].sort((a, b) => a.order - b.order)) {
    const v = (answers[item.id]?.value ?? '').trim()
    const photos = answers[item.id]?.photos ?? []
    if (photos.length > MAX_PROOF_PHOTOS) problems.push({ itemId: item.id, message: `At most ${MAX_PROOF_PHOTOS} proof photos for "${item.question}".` })
    if (item.mandatory && !v) {
      problems.push({ itemId: item.id, message: `Please answer: "${item.question}"` })
      continue
    }
    if (item.answerType === 'number' && v && !Number.isFinite(Number(v))) {
      problems.push({ itemId: item.id, message: `"${item.question}" must be a number.` })
    }
    if (item.critical && item.answerType === 'yesno' && v === 'No') {
      problems.push({
        itemId: item.id,
        critical: true,
        message: `Critical safety item "${item.question}" is answered No. The checklist cannot be submitted until it is resolved.`,
      })
      continue
    }
    if (opts.proofForCritical && item.critical && item.answerType !== 'photo' && v && photos.length === 0) {
      problems.push({ itemId: item.id, proof: true, message: `Add a proof photo for critical item "${item.question}".` })
    }
  }
  return problems
}

// ---------------------------------------------------------------------------
// Applying transitions
// ---------------------------------------------------------------------------

export interface ActionInput {
  comment?: string
  answers?: Record<string, ChecklistAnswer>
  work?: { answers: Record<string, ChecklistAnswer>; remarks: string; signatureFileId?: string; verification?: VendorVerification; spareParts: SparePart[] }
  /** Reviewer ticked "vendor photo and ID card checked" (Review & Close) */
  vendorChecked?: boolean
  extend?: { type: Extension['type']; typeOfRequest: TypeOfRequest; newStart: number; newEnd: number }
  fireWatch?: { by: string; at: number }
}

export type TransitionResult =
  | { ok: true; permit: WorkPermit; log: StatusLog; notify: ProfileId[] }
  | { ok: false; error: string; problems?: ChecklistProblem[] }

const fail = (error: string, problems?: ChecklistProblem[]): TransitionResult => ({ ok: false, error, problems })

export function makeLog(
  action: string,
  from: PermitStatus | null,
  to: PermitStatus,
  byName: string,
  byRole: string,
  at: number,
  comment?: string,
): StatusLog {
  return Object.freeze({ id: uid('log_'), at, action, from, to, byName, byRole, comment: comment?.trim() || undefined })
}

/** Who gets the simulated email after a change: the next actor plus the requester; never the actor themself. */
export function recipientsAfter(p: WorkPermit, actorId: ProfileId | 'system'): ProfileId[] {
  const set = new Set<ProfileId>([p.requesterId])
  const n = nextActor(p)
  if (n) set.add(n)
  if (actorId !== 'system') set.delete(actorId)
  if (set.size === 0 && p.actors.approver !== actorId) set.add(p.actors.approver) // keep the site manager informed
  return [...set]
}

export const ID_TYPES = ['Aadhaar', 'Company ID card', 'Driving Licence', 'PAN card', 'Voter ID', 'Other'] as const
export const MAX_ID_PHOTOS = 2
export const MAX_OTHER_PHOTOS = 6

/** Vendor verification rules at completion: who and which ID; photos of the person and ID card when `photosRequired`. */
export function verificationProblem(v: VendorVerification | undefined, photosRequired: boolean): string | null {
  if (!v) return 'Vendor verification is missing.'
  if (!v.personName.trim()) return "Enter the vendor person's name."
  if (!v.idType) return 'Select the ID type.'
  const count = (k: VendorVerification['photos'][number]['kind']) => v.photos.filter((x) => x.kind === k).length
  if (photosRequired && count('vendor') < 1) return 'A photo of the vendor person is mandatory.'
  if (photosRequired && count('idCard') < 1) return 'A photo of the ID card is mandatory.'
  if (count('vendor') > 1) return 'Only one vendor photo can be added.'
  if (count('idCard') > MAX_ID_PHOTOS) return `At most ${MAX_ID_PHOTOS} ID card photos (front and back).`
  if (count('other') > MAX_OTHER_PHOTOS) return `At most ${MAX_OTHER_PHOTOS} other photos.`
  return null
}

/** Rules for a new planned window (direct Extend, a request, and again when the request is approved). */
export function checkExtension(
  p: WorkPermit,
  e: { type: Extension['type']; newStart: number; newEnd: number },
  ctx: ActionContext,
): string | null {
  const { now, settings } = ctx
  if (!(e.newEnd > e.newStart)) return 'Planned end must be after planned start.'
  if (e.newEnd <= now) return `The new planned end (${fmtDateTime(e.newEnd)}) has already passed.`
  if (e.newEnd <= p.plannedEnd) return `New planned end must be later than the current end (${fmtDateTime(p.plannedEnd)}).`
  if (e.newStart < now - 5 * MIN && e.type === 'Future Date') return 'Planned start cannot be in the past for a future-date extension.'
  const wh = checkWorkWindow(e.newStart, e.newEnd, settings)
  if (wh.start || wh.end) return (wh.start ?? wh.end)!
  if (e.newEnd - e.newStart > p.maxDurationHours * HOUR) return `The window cannot be longer than ${p.maxDurationHours} hours for this permit type.`
  return null
}

export function applyTransition(
  p: WorkPermit,
  key: ActionKey,
  input: ActionInput,
  actorId: ProfileId,
  ctx: ActionContext,
): TransitionResult {
  const def = TRANSITION_BY_KEY[key]
  if (!def) return fail('Unknown action.')
  if (def.feature && !ctx.settings.features[def.feature]) return fail(`${def.label} is switched off in Setup.`)
  if (def.hiddenWhen && ctx.settings.features[def.hiddenWhen]) return fail('Extensions need approval: use Request Extension.')
  if (!def.from.includes(p.status)) return fail(`${def.label} is not allowed while the permit is ${p.status}.`)
  if (def.when && !def.when(p)) return fail('There is no extension request waiting on this permit.')

  const slot = slotOf(def, p)
  const expected = actorFor(p, slot)
  if (expected !== actorId) {
    return fail(`Only ${name(expected)} (${roleLabel(expected, slot)}) can ${def.label.toLowerCase()} this permit.`)
  }
  const blocked = def.guard?.(p, ctx)
  if (blocked) return fail(blocked)

  const comment = input.comment?.trim() ?? ''
  if (def.reason === 'required' && !comment) return fail('A reason is required.')

  const { now } = ctx
  let next: WorkPermit = { ...p }
  let logComment = comment

  switch (key) {
    case 'edit':
      // field changes are applied by the caller via applyEdit; kept here for completeness
      break
    case 'sendBack':
      next.sentBack = true
      break
    case 'approve':
      next.sentBack = false
      break
    case 'prepare': {
      const answers = input.answers ?? {}
      const problems = checkChecklist(p.readinessChecklist, answers, { proofForCritical: proofRules(ctx.settings).criticalRequired })
      if (problems.length) return fail(problems[0].message, problems)
      next.readiness = { answers, byId: actorId, byName: name(actorId), at: now }
      logComment = [proofNote(answers), logComment].filter(Boolean).join('. ')
      break
    }
    case 'issuerSendBack':
      // readiness checklist reopens; previous answers stay as the starting point
      break
    case 'startWork':
      next.actualStart = now
      break
    case 'submitWork': {
      const w = input.work
      if (!w) return fail('Work checklist answers are missing.')
      const problems = checkChecklist(p.workChecklist, w.answers, { proofForCritical: proofRules(ctx.settings).criticalRequired })
      if (problems.length) return fail(problems[0].message, problems)
      let verification: VendorVerification | undefined
      if (ctx.settings.features.vendorPhotos) {
        const problem = verificationProblem(w.verification, ctx.settings.features.vendorPhotosRequired)
        if (problem) return fail(problem)
        verification = { ...w.verification!, personName: w.verification!.personName.trim(), idNumber: w.verification!.idNumber?.trim() || undefined }
      } else if (!w.signatureFileId) return fail('Signature is mandatory.')
      for (const sp of w.spareParts) {
        if (!sp.part.trim()) return fail('Every spare part row needs a part name.')
        if (sp.allocated < 0 || sp.used < 0) return fail('Spare part quantities cannot be negative.')
        if (sp.used > sp.allocated) return fail(`Used quantity for "${sp.part}" is more than allocated.`)
      }
      next.work = {
        answers: w.answers,
        remarks: w.remarks.trim(),
        ...(verification ? { verification } : { signatureFileId: w.signatureFileId }),
        byId: actorId,
        byName: name(actorId),
        at: now,
      }
      next.spareParts = w.spareParts
      next.actualEnd = now
      if (w.remarks.trim() && !logComment) logComment = w.remarks.trim()
      logComment = [proofNote(w.answers), logComment].filter(Boolean).join('. ')
      break
    }
    case 'close': {
      // the reviewer confirms the vendor photos when there are any to check
      if (p.work?.verification?.photos.length && ctx.settings.features.vendorPhotos) {
        if (!input.vendorChecked) return fail('Confirm that you have checked the vendor photo and ID card.')
        next.vendorChecked = { by: name(actorId), at: now }
        logComment = ['Vendor photo and ID card checked', comment].filter(Boolean).join('. ')
      }
      if (p.fireWatchRequired && ctx.settings.features.fireWatchOnClose) {
        const fw = input.fireWatch
        if (!fw?.by.trim() || !fw.at) return fail('"Fire watch done by" and "Fire watch completed at" are mandatory for this permit type.')
        if (p.actualEnd && fw.at < Math.floor(p.actualEnd / MIN) * MIN) return fail('Fire watch must be completed after the work ended.')
        if (fw.at > now + MIN) return fail('Fire watch completion time cannot be in the future.')
        next.fireWatch = { by: fw.by.trim(), at: fw.at }
        logComment = [`Fire watch by ${fw.by.trim()} until ${fmtDateTime(fw.at)}`, logComment || comment].filter(Boolean).join('. ')
      }
      break
    }
    case 'reopen':
      next.actualEnd = undefined
      break
    case 'suspend':
      next.previousStatus = p.status
      break
    case 'resume': {
      const answers = input.answers ?? {}
      const problems = checkChecklist(p.readinessChecklist, answers, { proofForCritical: proofRules(ctx.settings).criticalRequired })
      if (problems.length) return fail(problems[0].message, problems)
      const base = p.readiness ?? { answers, byId: actorId, byName: name(actorId), at: now }
      next.readiness = { ...base, answers, reconfirmedBy: name(actorId), reconfirmedAt: now }
      logComment = [proofNote(answers), logComment].filter(Boolean).join('. ')
      break
    }
    case 'extend': {
      const e = input.extend
      if (!e) return fail('Extension details are missing.')
      const problem = checkExtension(p, e, ctx)
      if (problem) return fail(problem)
      next.extensions = [...p.extensions, { ...e, oldStart: p.plannedStart, oldEnd: p.plannedEnd, byName: name(actorId), at: now }]
      next.plannedStart = e.newStart
      next.plannedEnd = e.newEnd
      next.typeOfRequest = e.typeOfRequest
      next.extensionRequest = undefined // a request raised before approval was switched off is settled by this
      logComment = [`New window ${fmtDateTime(e.newStart)} to ${fmtDateTime(e.newEnd)}`, comment].filter(Boolean).join('. ')
      break
    }
    case 'requestExtension': {
      const e = input.extend
      if (!e) return fail('Extension details are missing.')
      const problem = checkExtension(p, e, ctx)
      if (problem) return fail(problem)
      const approverSlot = ctx.settings.extensionApprover ?? 'issuer'
      next.extensionRequest = { ...e, reason: comment ?? '', byName: name(actorId), at: now, approverSlot }
      logComment = [`Asked for ${fmtDateTime(e.newStart)} to ${fmtDateTime(e.newEnd)}`, comment].filter(Boolean).join('. ')
      break
    }
    case 'approveExtension': {
      const r = p.extensionRequest!
      const problem = checkExtension(p, r, ctx)
      if (problem) return fail(problem)
      next.extensions = [
        ...p.extensions,
        { type: r.type, typeOfRequest: r.typeOfRequest, newStart: r.newStart, newEnd: r.newEnd, oldStart: p.plannedStart, oldEnd: p.plannedEnd, byName: r.byName, at: now, approvedBy: name(actorId), reason: r.reason },
      ]
      next.plannedStart = r.newStart
      next.plannedEnd = r.newEnd
      next.typeOfRequest = r.typeOfRequest
      next.extensionRequest = undefined
      logComment = [`New window ${fmtDateTime(r.newStart)} to ${fmtDateTime(r.newEnd)}`, comment].filter(Boolean).join('. ')
      break
    }
    case 'rejectExtension':
    case 'withdrawExtension': {
      const r = p.extensionRequest!
      next.extensionRequest = undefined
      logComment = [`Requested ${fmtDateTime(r.newStart)} to ${fmtDateTime(r.newEnd)}`, comment].filter(Boolean).join('. ')
      break
    }
  }

  const to: PermitStatus = def.to === 'same' ? p.status : def.to === 'previous' ? (p.previousStatus ?? 'Issued') : def.to
  if (key === 'resume') next.previousStatus = undefined
  next.status = to
  // a waiting extension request ends when the permit leaves the extendable statuses (work submitted, suspended, cancelled …)
  if (next.extensionRequest && !EXTENDABLE.includes(to)) next.extensionRequest = undefined

  const log = makeLog(def.logAction, p.status, to, name(actorId), roleLabel(actorId, slot), now, logComment)
  next.statusLog = [...p.statusLog, log]
  return { ok: true, permit: next, log, notify: recipientsAfter(next, actorId) }
}

/** System transition: open, not-yet-started permit past its planned end becomes Expired. */
export function applySystemExpiry(p: WorkPermit, now: number, settings: Settings): WorkPermit | null {
  if (!settings.features.autoExpiry || !canAutoExpire(p) || now <= p.plannedEnd) return null
  const log = makeLog(
    'Expired automatically',
    p.status,
    'Expired',
    'System',
    'Automatic expiry check',
    Math.min(now, p.plannedEnd + MIN),
    `Planned end ${fmtDateTime(p.plannedEnd)} passed without an extension.`,
  )
  return { ...p, previousStatus: p.status, status: 'Expired', extensionRequest: undefined, statusLog: [...p.statusLog, log] }
}

/** Requester edit while Requested. Resubmits when the permit had been sent back. */
export function applyEdit(p: WorkPermit, changes: Partial<WorkPermit>, actorId: ProfileId, now: number): TransitionResult {
  if (p.status !== 'Requested') return fail('A permit can only be edited while Requested.')
  if (p.requesterId !== actorId) return fail(`Only ${name(p.requesterId)} (requester) can edit this permit.`)
  const resubmit = !!p.sentBack
  const next: WorkPermit = { ...p, ...changes, sentBack: false }
  const log = makeLog(resubmit ? 'Edited and resubmitted' : 'Edited', 'Requested', 'Requested', name(actorId), roleLabel(actorId, 'requester'), now)
  next.statusLog = [...p.statusLog, log]
  return { ok: true, permit: next, log, notify: recipientsAfter(next, actorId) }
}

/** Text of the simulated email for a log entry. */
export function notificationText(p: WorkPermit, log: StatusLog): string {
  const change = log.from && log.from !== log.to ? ` Status: ${log.from} → ${log.to}.` : ` Status: ${log.to}.`
  return `${p.reference} "${p.title}": ${log.action} by ${log.byName}.${change}${log.comment ? ` Comment: ${log.comment}` : ''}`
}
