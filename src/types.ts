// ---------- People ----------
export type ProfileId = 'ravi' | 'priya' | 'arjun' | 'meena'

/** Lifecycle actor slots. "requester" is the permit's own requester; the rest come from Approval Mapping. */
export type ActorSlot = 'requester' | 'approver' | 'issuer' | 'validator' | 'reviewer'

export interface Profile {
  id: ProfileId
  name: string
  shortRole: string // e.g. "FM Supervisor"
  employeeId: string
  email: string
  mobile: string
  canCreate: boolean
}

// ---------- Masters ----------
export interface Site {
  code: string
  name: string
  group: string
}

export interface LocationNode {
  id: string
  block: string
  building: string
  floor: string
  location: string
  /** undefined = active (older saved data) */
  active?: boolean
}

export interface Asset {
  id: string
  name: string
  category: string
  locationId: string
  /** undefined = active (older saved data) */
  active?: boolean
}

export type AccessLevel = 'admin' | 'normal'

/** A person in the employee directory. Demo profiles are linked through profileId. */
export interface Employee {
  id: string
  employeeId: string
  name: string
  designation: string
  email: string
  mobile: string
  /** admin = can open Setup; normal = uses permits only */
  access: AccessLevel
  active: boolean
  profileId?: ProfileId
}

export interface Vendor {
  id: string
  name: string
  contactPerson: string
  mobile: string
  active: boolean
}

export interface TypeOfWork {
  id: string
  name: string
  active: boolean
}

export interface PermitType {
  id: string
  name: string
  maxDurationHours: number
  fireWatchRequired: boolean
  readinessChecklistId: string
  workChecklistId: string
  active: boolean
}

export type AnswerType = 'yesno' | 'text' | 'number' | 'photo'

export interface ChecklistItem {
  id: string
  question: string
  answerType: AnswerType
  mandatory: boolean
  critical: boolean
  order: number
  /** Facility issue (cleaning, safety precaution…): a "No" answer can go on the checklist's Helpdesk ticket. Not for the vendor's own items. */
  helpdesk?: boolean
}

export type ChecklistKind = 'readiness' | 'work'

export interface ChecklistTemplate {
  id: string
  name: string
  kind: ChecklistKind
  items: ChecklistItem[]
  active: boolean
}

export interface ApprovalMapping {
  permitTypeId: string
  approver: ProfileId
  issuer: ProfileId
  validator: ProfileId
  reviewer: ProfileId
  active: boolean
}

/** On/off switches for features that are proposed additions (not in the Helix Sense guide). */
export interface FeatureFlags {
  reject: boolean
  sendBack: boolean
  suspendResume: boolean
  reopen: boolean
  fireWatchOnClose: boolean
  autoExpiry: boolean
  validationWindow: boolean
  extensionLimit: boolean
  /** Site work hours: planned start and end must fall inside the daily window */
  workHours: boolean
  /** Extensions are requested by the requester and approved by the issuer (or approver) */
  extensionApproval: boolean
  /** Create Work Permit offers "Scan QR" (demo: fills equipment, location and vendor) */
  qrCreate: boolean
  /** Work checklist asks for vendor photo + ID card photo (+ others) instead of a signature */
  vendorPhotos: boolean
  /** Vendor photo and ID card photo must be taken (off = optional, for demos without a camera) */
  vendorPhotosRequired: boolean
  /** Checklist items (readiness and work) can carry proof photos */
  checklistPhotos: boolean
  /** Critical checklist items need at least one proof photo (off = optional, for demos without a camera) */
  checklistPhotosRequired: boolean
  /** "Raise Helpdesk Ticket" button on checklists when facility items are answered No (one ticket per checklist) */
  helpdeskTickets: boolean
  /** Insights shows the Safety & Performance section (KPIs, stage times, exceptions, live areas, vendor scorecard) */
  analytics: boolean
}

export type FeatureKey = keyof FeatureFlags

/** Daily window in which work may be done at the site (IST, same day). */
export interface WorkHours {
  /** hh:mm, 24-hour */
  start: string
  end: string
  /** Employees alerted when a permit is still open at the end of the window */
  notifyEmployeeIds: string[]
  /** Also alert the permit's own requester and issuer */
  notifyPermitPeople: boolean
}

export interface Settings {
  workHours: WorkHours
  /** Who approves extension requests */
  extensionApprover: 'issuer' | 'approver'
  validationWindowMinutes: number
  expiryReminderMinutes: number
  maxExtensions: number
  showPoReference: boolean
  showEhsInfo: boolean
  features: FeatureFlags
}

// ---------- Permit ----------
export type PermitStatus =
  | 'Requested'
  | 'Approved'
  | 'Prepared'
  | 'Issued'
  | 'Validated'
  | 'Work In Progress'
  | 'Pending Review'
  | 'Closed'
  | 'Rejected'
  | 'Cancelled'
  | 'Suspended'
  | 'Expired'

export type TypeOfRequest = 'Normal' | 'Emergency'

export interface ChecklistSnapshot {
  templateId: string
  name: string
  items: ChecklistItem[]
}

export interface ChecklistAnswer {
  /** 'Yes' | 'No' for yesno, free text, number as string, or a stored file id for photo */
  value: string
  comment?: string
  /** Proof photos taken for this item (stored file ids) */
  photos?: string[]
}

export interface ChecklistResponse {
  answers: Record<string, ChecklistAnswer>
  byId: ProfileId
  byName: string
  at: number
  /** Readiness re-confirmed on resume after suspension. */
  reconfirmedBy?: string
  reconfirmedAt?: number
}

export type HelpdeskCategory = 'Housekeeping' | 'Safety precaution' | 'Facility'

/** One facility item answered No, as listed on a Helpdesk ticket. */
export interface HelpdeskIssue {
  itemId: string
  question: string
  category: HelpdeskCategory
  comment?: string
}

/**
 * Ticket in the Helpdesk module (simulated), raised with the "Raise Helpdesk Ticket" button.
 * One ticket covers a whole checklist and lists every facility item answered No.
 */
export interface HelpdeskTicket {
  id: string
  /** HD-10421 */
  number: string
  checklist: ChecklistKind
  issues: HelpdeskIssue[]
  location: string
  raisedAt: number
  raisedBy: string
  /** Simulated: tickets are handled in Helpdesk, so they stay Open here */
  status: 'Open'
}

export type CompletionPhotoKind = 'vendor' | 'idCard' | 'other'

/** A photo taken at completion to verify who did the work. */
export interface CompletionPhoto {
  id: string
  kind: CompletionPhotoKind
  /** key in IndexedDB */
  fileId: string
  caption?: string
  at: number
}

/** Vendor verification at completion (proposed; replaces the signature when switched on). */
export interface VendorVerification {
  personName: string
  idType: string
  idNumber?: string
  photos: CompletionPhoto[]
}

export interface WorkResponse extends ChecklistResponse {
  remarks: string
  /** Signature (documented in the Helix guide); used when vendor photos are switched off and on older permits */
  signatureFileId?: string
  verification?: VendorVerification
}

export interface SparePart {
  id: string
  part: string
  allocated: number
  used: number
}

export interface Extension {
  type: 'Current Date' | 'Future Date'
  typeOfRequest: TypeOfRequest
  oldStart: number
  oldEnd: number
  newStart: number
  newEnd: number
  byName: string
  at: number
  /** Set when the extension went through Request Extension */
  approvedBy?: string
  reason?: string
}

/** An extension asked for by the requester, waiting for approval. */
export interface ExtensionRequest {
  type: Extension['type']
  typeOfRequest: TypeOfRequest
  newStart: number
  newEnd: number
  reason: string
  byName: string
  at: number
  /** Who must decide (fixed when the request is made) */
  approverSlot: 'issuer' | 'approver'
}

export interface Attachment {
  id: string
  name: string
  mime: string
  size: number
  fileId: string // key in IndexedDB
}

export interface StatusLog {
  readonly id: string
  at: number
  action: string
  from: PermitStatus | null
  to: PermitStatus
  byName: string
  byRole: string
  comment?: string
}

export interface PermitActors {
  approver: ProfileId
  issuer: ProfileId
  validator: ProfileId
  reviewer: ProfileId
}

export interface WorkPermit {
  id: string
  reference: string // WP-00001
  /** Short name of the work, shown in lists, headings and emails */
  title: string
  /** Fuller explanation of the work */
  description: string
  siteCode: string
  requesterId: ProfileId
  requestee: 'Self' | 'Other'
  requesteeName?: string
  /** Contact of the person the work is for, when requestee is Other */
  requesteeEmail?: string
  requesteeMobile?: string
  assetType: 'Equipment' | 'Space'
  assetId?: string
  locationId: string
  typeOfRequest: TypeOfRequest
  typeOfWorkId: string
  permitTypeId: string
  plannedStart: number
  plannedEnd: number
  actualStart?: number
  actualEnd?: number
  poReference?: string
  hazards?: string
  vendorId: string
  vendorContact: string
  vendorMobile: string
  workers?: number
  attachments: Attachment[]
  readinessChecklist: ChecklistSnapshot
  workChecklist: ChecklistSnapshot
  fireWatchRequired: boolean
  maxDurationHours: number
  readiness?: ChecklistResponse
  work?: WorkResponse
  spareParts: SparePart[]
  extensions: Extension[]
  extensionRequest?: ExtensionRequest
  /** Helpdesk tickets raised from this permit's checklists */
  helpdeskTickets?: HelpdeskTicket[]
  fireWatch?: { by: string; at: number }
  /** Reviewer confirmed the vendor photo and ID card at closure */
  vendorChecked?: { by: string; at: number }
  actors: PermitActors
  status: PermitStatus
  previousStatus?: PermitStatus
  sentBack?: boolean
  createdAt: number
  /** Append-only audit trail. Never edited or removed. */
  statusLog: readonly Readonly<StatusLog>[]
}

export interface AppNotification {
  id: string
  at: number
  to: ProfileId
  permitId: string
  reference: string
  message: string
  read: boolean
  /** email = simulated workflow email (default); reminder = ending soon / overdue; expiry = automatic expiry; afterHours = still open when site work hours ended */
  kind?: 'email' | 'reminder' | 'expiry' | 'afterHours'
}

export interface SavedFilter {
  id: string
  name: string
  values: PermitFilter
}

export interface PermitFilter {
  site: string
  permitTypeId: string
  typeOfWorkId: string
  typeOfRequest: string
  status: string
  permitId: string
  vendorId: string
  dateWise: 'plannedStart' | 'createdOn'
  from: string // yyyy-mm-dd
  to: string
  requesterId: string
  assetId: string
}
