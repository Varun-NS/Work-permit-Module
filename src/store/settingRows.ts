/** The rows of Setup › Time Rules and Setup › Field Configuration (shared by the screens and the Excel download / upload). */
import type { Employee, FeatureKey, Settings } from '../types'
import type { TimeKey } from './setupRules'
import { workHoursLabel } from './workHours'

export interface SettingRow {
  key: string
  name: string
  details: (s: Settings, employees: Employee[]) => string
  info: string
  source: 'documented' | 'proposed'
  /** a feature flag or a boolean setting that this row switches */
  feature?: FeatureKey
  setting?: 'showPoReference' | 'showEhsInfo'
  /** numeric setting edited with the Edit action */
  edit?: TimeKey
  /** setting with its own edit pop-up */
  custom?: 'workHours' | 'extensionApprover'
  /** turning it off removes a safety control: ask first */
  safety?: boolean
}

const alertNames = (s: Settings, employees: Employee[]) =>
  [
    ...s.workHours.notifyEmployeeIds.map((id) => employees.find((e) => e.id === id && e.active)?.name).filter(Boolean),
    ...(s.workHours.notifyPermitPeople ? ['requester & issuer'] : []),
  ].join(', ') || 'nobody'

export const TIME_ROWS: SettingRow[] = [
  {
    key: 'workHours',
    name: 'Site work hours',
    details: (s, emps) => `Work only ${workHoursLabel(s.workHours)}, start and end on the same day. Still open at ${s.workHours.end}: alert ${alertNames(s, emps)}`,
    info: 'Planned start and end of every new or edited permit, and of every extension, must fall inside these hours on the same day; Start Work is blocked outside them. When the hours end, every permit that is still open raises one alert (status log entry, in-app notification for demo profiles, simulated email for everyone on the list). Click Edit to change the hours or the people.',
    source: 'proposed',
    feature: 'workHours',
    custom: 'workHours',
    safety: true,
  },
  {
    key: 'extensionApproval',
    name: 'Extension approval',
    details: (s) =>
      `Requester asks for more time (reason required); the ${s.extensionApprover === 'approver' ? 'approver' : 'issuer'} approves or rejects. The new time must stay inside site work hours`,
    info: 'Replaces the direct Extend action with Request Extension. The request waits on the permit (shown in the Approvals bell and My Work Area of the person who decides); the planned window changes only when it is approved. The requester can withdraw it. Switched off, the requester extends directly (as in the Helix guide).',
    source: 'proposed',
    feature: 'extensionApproval',
    custom: 'extensionApprover',
  },
  {
    key: 'validation',
    name: 'Validation window',
    details: (s) => `Validate from ${s.validationWindowMinutes} min before planned start until planned end`,
    info: 'The validator can validate an issued permit only inside this window. Switched off, validation is allowed at any time.',
    source: 'proposed',
    feature: 'validationWindow',
    edit: 'validationWindowMinutes',
    safety: true,
  },
  {
    key: 'reminder',
    name: 'Expiry reminder',
    details: (s) => `Warn ${s.expiryReminderMinutes} min before planned end`,
    info: 'Open permits ending within this time show an "Ends in" tag, a banner on the permit and a reminder.',
    source: 'proposed',
    edit: 'expiryReminderMinutes',
  },
  {
    key: 'extensions',
    name: 'Maximum extensions',
    details: (s) => `${s.maxExtensions} extension${s.maxExtensions === 1 ? '' : 's'} per permit`,
    info: 'Extend (documented in the Helix guide) is limited to this many times per permit. Switched off, there is no limit.',
    source: 'proposed',
    feature: 'extensionLimit',
    edit: 'maxExtensions',
  },
  {
    key: 'expiry',
    name: 'Automatic expiry',
    details: () => 'Not-started permits expire at planned end; work in progress is flagged Overdue, never expired',
    info: 'Checked when the app loads and every minute. Permits in Requested, Approved, Prepared, Issued or Validated (or suspended before work started) become Expired with a System entry in the status log.',
    source: 'proposed',
    feature: 'autoExpiry',
    safety: true,
  },
]

export const FIELD_ROWS: SettingRow[] = [
  {
    key: 'vendorPhotos',
    name: 'Vendor photos at completion',
    details: () => 'Work checklist asks for a vendor photo and ID card photo (plus up to 6 other photos) instead of a signature; the reviewer confirms them at closure',
    info: 'Lets the reviewer verify who did the work and their credentials. Switched off, the work checklist asks for a signature instead (as in the Helix guide). Permits already submitted keep what they were submitted with.',
    source: 'proposed',
    feature: 'vendorPhotos',
  },
  {
    key: 'vendorPhotosRequired',
    name: 'Vendor photos mandatory',
    details: () => 'Vendor photo and ID card photo must be taken before the work checklist can be submitted',
    info: 'Off by default in this demo so the flow can continue without a camera ("Use sample photo" adds an illustrated sample). Turn it on for real use. Applies only while "Vendor photos at completion" is on. The reviewer is asked to confirm the photos at closure whenever any were taken.',
    source: 'proposed',
    feature: 'vendorPhotosRequired',
    safety: true,
  },
  {
    key: 'qr',
    name: 'Scan QR on Create',
    details: () => 'Create Work Permit offers Enter manually or Scan QR; a scan fills Equipment, Work Location and Vendor',
    info: 'Demo: the scanner picks one of the sample equipment QR stickers. Vendor contact person and mobile are left for the requester to enter. Switched off, Create Work Permit opens the form directly.',
    source: 'proposed',
    feature: 'qrCreate',
  },
  {
    key: 'checklistPhotos',
    name: 'Proof photos on checklist items',
    details: () => 'Readiness and work checklist items get a camera button to add up to 3 proof photos each',
    info: 'Lets the requester attach evidence (e.g. extinguisher in place, isolation lock fitted) to any answer. The photos show on the permit\'s checklist tabs, in the status log count and on the printed permit. "Use sample photo" adds an illustrated sample for demos.',
    source: 'proposed',
    feature: 'checklistPhotos',
  },
  {
    key: 'checklistPhotosRequired',
    name: 'Proof photo mandatory for critical items',
    details: () => 'Every critical checklist item needs at least one proof photo before the checklist can be submitted',
    info: 'Off by default in this demo so the flow can continue without a camera. Applies to the readiness checklist, the resume re-check and the work checklist, and only while "Proof photos on checklist items" is on.',
    source: 'proposed',
    feature: 'checklistPhotosRequired',
    safety: true,
  },
  {
    key: 'helpdeskTickets',
    name: 'Helpdesk tickets from checklists',
    details: () => 'Shows a Raise Helpdesk Ticket button on a checklist when facility items (cleaning, safety precautions) are answered No; one ticket per checklist',
    info: 'Nothing is raised automatically: the person filling the checklist presses the button. One ticket covers the whole checklist and lists every facility item answered No; items answered No later can be added to it. Which items count is set per item in Setup › Checklists (Helpdesk column); the vendor\'s own items (tools, PPE, competence) are never included. In this demo the Helpdesk module is simulated.',
    source: 'proposed',
    feature: 'helpdeskTickets',
  },
  {
    key: 'analytics',
    name: 'Safety & Performance analytics',
    details: () => 'Insights shows KPIs, time in each stage, raised vs closed, exceptions, live work by area and a vendor scorecard',
    info: 'Worked out from each permit\'s status log; nothing extra is recorded. Switched off, Insights shows only the tiles, the two charts and the expiring list.',
    source: 'proposed',
    feature: 'analytics',
  },
  { key: 'po', name: 'PO Reference field', details: () => 'Shown on Create and on the permit overview', info: 'Optional purchase order reference.', source: 'proposed', setting: 'showPoReference' },
  { key: 'ehs', name: 'EHS Details section', details: () => 'Hazards and Precautions on Create and overview', info: 'Free-text hazards and controls for the work location.', source: 'proposed', setting: 'showEhsInfo' },
  { key: 'reject', name: 'Reject action', details: () => 'Approver can reject a requested permit (reason mandatory)', info: 'Not described in the Helix guide.', source: 'proposed', feature: 'reject' },
  { key: 'sendBack', name: 'Send Back actions', details: () => 'Approver, issuer and validator can send a permit back one step (reason mandatory)', info: 'Not described in the Helix guide.', source: 'proposed', feature: 'sendBack' },
  { key: 'suspend', name: 'Suspend / Resume', details: () => 'Issuer can stop work (reason mandatory) and resume after re-checking readiness', info: 'Not described in the Helix guide.', source: 'proposed', feature: 'suspendResume', safety: true },
  { key: 'reopen', name: 'Reopen from review', details: () => 'Reviewer can return a permit to Work In Progress (reason mandatory)', info: 'Not described in the Helix guide.', source: 'proposed', feature: 'reopen' },
  { key: 'fire', name: 'Fire watch on closure', details: () => 'Permit types with fire watch need "done by" and "completed at" to close', info: 'Applies to permit types marked "Fire watch required" (Hot Work).', source: 'proposed', feature: 'fireWatchOnClose', safety: true },
]
