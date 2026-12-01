/**
 * Sample data, generated relative to "now" on first load and on Reset demo data.
 * Every sample permit is created with buildPermit and then driven through the real
 * state machine (applyTransition / applySystemExpiry), so their status logs are genuine.
 */
import type {
  Employee,
  AppNotification,
  ApprovalMapping,
  Asset,
  Attachment,
  ChecklistAnswer,
  ChecklistItem,
  ChecklistSnapshot,
  ChecklistTemplate,
  LocationNode,
  PermitType,
  ProfileId,
  Settings,
  Site,
  SparePart,
  TypeOfWork,
  Vendor,
  VendorVerification,
  WorkHours,
  WorkPermit,
} from '../types'
import { applySystemExpiry, applyTransition, actorFor, notificationText, roleLabel, TRANSITION_BY_KEY, type ActionInput, type ActionKey } from '../store/lifecycle'
import { buildPermit, emptyDraft, type Masters, type PermitDraft } from '../store/permitDraft'
import { HOUR, MIN, dayKey, istAt } from '../lib/time'
import { refFor, uid } from '../lib/ids'
import { idCardSvg, samplePhotoSvg, vendorPersonSvg } from '../lib/samplePhotos'
import { DEFAULT_HELPDESK_QUESTIONS, nextTicketNumber, raiseTicket } from '../store/helpdesk'

// ---------------------------------------------------------------------------
// Masters
// ---------------------------------------------------------------------------

export const SITE: Site = { code: 'INC0000001', name: 'Demo Tech Park - Chennai FM', group: 'Demo Client Limited' }
export const siteLabel = (s: Site) => `${s.code} - ${s.name}`

const LOCATIONS: LocationNode[] = [
  { id: 'loc_ub_gf_dg', block: 'NA', building: 'Utility Block', floor: 'Ground Floor', location: 'UB-GF-DGR-02' },
  { id: 'loc_ub_tr_ch', block: 'NA', building: 'Utility Block', floor: 'Terrace', location: 'UB-TR-CH-01' },
  { id: 'loc_ub_tr_ws', block: 'NA', building: 'Utility Block', floor: 'Terrace', location: 'UB-TR-WS-02' },
  { id: 'loc_ub_b1_fp', block: 'NA', building: 'Utility Block', floor: 'Basement', location: 'UB-B1-PMP-01' },
  { id: 'loc_t1_05_ahu', block: 'NA', building: 'Tower-1', floor: '5th Floor', location: 'T1-05-AHU-R3' },
  { id: 'loc_t1_05_w12', block: 'NA', building: 'Tower-1', floor: '5th Floor', location: 'T1-05-5B-W-12' },
  { id: 'loc_t1_tr_lmr', block: 'NA', building: 'Tower-1', floor: 'Terrace', location: 'T1-TR-LMR-04' },
  { id: 'loc_t1_gf_fac', block: 'NA', building: 'Tower-1', floor: 'Ground Floor', location: 'T1-GF-FCD-E1' },
  { id: 'loc_t2_gf_lt', block: 'NA', building: 'Tower-2', floor: 'Ground Floor', location: 'T2-GF-LTP-B' },
  { id: 'loc_t2_gf_elr', block: 'NA', building: 'Tower-2', floor: 'Ground Floor', location: 'T2-GF-ELR-01' },
  { id: 'loc_t2_02_w27', block: 'NA', building: 'Tower-2', floor: '2nd Floor', location: 'T2-02-4A-W-27' },
]

/** Employee directory. The four demo profiles are linked and all start with Admin access. */
export const EMPLOYEES: Employee[] = [
  { id: 'emp_ravi', employeeId: 'S00410023', name: 'Ravi Kumar', designation: 'FM Supervisor', email: 'ravi.kumar@democlient.com', mobile: '9840012345', access: 'admin', active: true, profileId: 'ravi' },
  { id: 'emp_priya', employeeId: 'S00410007', name: 'Priya Menon', designation: 'Site FM Manager', email: 'priya.menon@democlient.com', mobile: '9840023456', access: 'admin', active: true, profileId: 'priya' },
  { id: 'emp_arjun', employeeId: 'S00410051', name: 'Arjun Rao', designation: 'HSE Officer', email: 'arjun.rao@democlient.com', mobile: '9840034567', access: 'admin', active: true, profileId: 'arjun' },
  { id: 'emp_meena', employeeId: 'S00410078', name: 'Meena Iyer', designation: 'Shift Engineer', email: 'meena.iyer@democlient.com', mobile: '9840045678', access: 'admin', active: true, profileId: 'meena' },
  { id: 'emp_anita', employeeId: 'S00410112', name: 'Anita Desai', designation: 'Facility Executive', email: 'anita.desai@democlient.com', mobile: '9840056789', access: 'normal', active: true },
  { id: 'emp_karthik', employeeId: 'S00410130', name: 'Karthik Subramanian', designation: 'Electrical Technician', email: 'karthik.s@democlient.com', mobile: '9840067890', access: 'normal', active: true },
  { id: 'emp_farah', employeeId: 'S00410147', name: 'Farah Sheikh', designation: 'Soft Services Supervisor', email: 'farah.sheikh@democlient.com', mobile: '9840078901', access: 'normal', active: true },
]

const ASSETS: Asset[] = [
  { id: 'ast_dg2', name: 'DG Set 2', category: 'Power', locationId: 'loc_ub_gf_dg' },
  { id: 'ast_ahu3', name: 'AHU-03', category: 'HVAC', locationId: 'loc_t1_05_ahu' },
  { id: 'ast_ltb', name: 'LT Panel B', category: 'Electrical', locationId: 'loc_t2_gf_lt' },
  { id: 'ast_ch1', name: 'Chiller 1', category: 'HVAC', locationId: 'loc_ub_tr_ch' },
  { id: 'ast_lift4', name: 'Lift 4', category: 'Vertical Transport', locationId: 'loc_t1_tr_lmr' },
  { id: 'ast_fp', name: 'Fire Pump', category: 'Fire Fighting', locationId: 'loc_ub_b1_fp' },
]

const VENDORS: Vendor[] = [
  { id: 'ven_coolair', name: 'Coolair HVAC Services', contactPerson: 'Suresh Babu', mobile: '9884012301', active: true },
  { id: 'ven_spark', name: 'Spark Electricals', contactPerson: 'Manoj Pillai', mobile: '9884012302', active: true },
  { id: 'ven_buildright', name: 'BuildRight Civil Works', contactPerson: 'Karthik Raja', mobile: '9884012303', active: true },
  { id: 'ven_safelift', name: 'SafeLift Elevators', contactPerson: 'Imran Khan', mobile: '9884012304', active: true },
]

const TYPES_OF_WORK: TypeOfWork[] = ['Mechanical', 'Electrical', 'Civil', 'HVAC', 'Plumbing', 'IT'].map((n) => ({
  id: 'tow_' + n.toLowerCase(),
  name: n,
  active: true,
}))

let itemSeq = 0
const item = (question: string, opts: Partial<ChecklistItem> = {}): ChecklistItem => ({
  id: `ci_${++itemSeq}`,
  question,
  answerType: 'yesno',
  mandatory: true,
  critical: false,
  order: itemSeq,
  ...opts,
})
const C = { critical: true }

function checklists(): ChecklistTemplate[] {
  itemSeq = 0
  const list: ChecklistTemplate[] = [
    {
      id: 'cl_hot',
      name: 'Hot Work Readiness Checklist',
      kind: 'readiness',
      active: true,
      items: [
        item('Fire extinguisher placed at site', C),
        item('Combustible material removed from the area', C),
        item('Smoke detectors in the area isolated by BMS team'),
        item('Fire watch person assigned', C),
        item('Welding equipment and cables in good condition'),
        item('Technicians competent for hot work'),
        item('Photo of the prepared work area', { answerType: 'photo', mandatory: false }),
      ],
    },
    {
      id: 'cl_elec',
      name: 'Electrical Readiness Checklist',
      kind: 'readiness',
      active: true,
      items: [
        item('Electrical supply isolated and LOTO implemented', C),
        item('Caution board displayed at the site of work'),
        item('All tools and gear in good condition and insulated'),
        item('Technicians authorised and competent for electrical work', { answerType: 'text' }),
        item('Equipment earthed', C),
      ],
    },
    {
      id: 'cl_wah',
      name: 'Work at Height Readiness Checklist',
      kind: 'readiness',
      active: true,
      items: [
        item('Full body harness provided and inspected', C),
        item('Ladder or scaffold inspected and tagged', C),
        item('Area below barricaded'),
        item('Workers fit for work at height'),
      ],
    },
    {
      id: 'cl_cs',
      name: 'Confined Space Readiness Checklist',
      kind: 'readiness',
      active: true,
      items: [
        item('Atmosphere tested and safe to enter', C),
        item('Standby person at the entry', C),
        item('Ventilation provided'),
        item('Rescue equipment available'),
      ],
    },
    {
      id: 'cl_civil',
      name: 'Civil and Others Readiness Checklist',
      kind: 'readiness',
      active: true,
      items: [item('Area barricaded'), item('Caution board displayed'), item('PPE provided to all workers'), item('Tools in good condition')],
    },
    {
      id: 'cl_work',
      name: 'Work Permit Checklist',
      kind: 'work',
      active: true,
      items: [
        item('Work validated by the respective team'),
        item('Tools and tackles removed from the work location'),
        item('Lockout and tagout removed and supply restored'),
        item('Assigned task completed'),
        item('Area cleaned'),
        item('Remarks', { answerType: 'text', mandatory: false }),
      ],
    },
  ]
  // Facility items (cleaning, safety precautions): a No raises a Helpdesk ticket. Vendor's own items do not.
  for (const c of list) for (const i of c.items) if (DEFAULT_HELPDESK_QUESTIONS.has(i.question)) i.helpdesk = true
  return list
}

const PERMIT_TYPES: PermitType[] = [
  { id: 'pt_hot', name: 'Hot Work', maxDurationHours: 8, fireWatchRequired: true, readinessChecklistId: 'cl_hot', workChecklistId: 'cl_work', active: true },
  { id: 'pt_elec', name: 'Electrical', maxDurationHours: 10, fireWatchRequired: false, readinessChecklistId: 'cl_elec', workChecklistId: 'cl_work', active: true },
  { id: 'pt_wah', name: 'Work at Height', maxDurationHours: 10, fireWatchRequired: false, readinessChecklistId: 'cl_wah', workChecklistId: 'cl_work', active: true },
  { id: 'pt_cs', name: 'Confined Space', maxDurationHours: 6, fireWatchRequired: false, readinessChecklistId: 'cl_cs', workChecklistId: 'cl_work', active: true },
  { id: 'pt_civil', name: 'Civil and Others', maxDurationHours: 12, fireWatchRequired: false, readinessChecklistId: 'cl_civil', workChecklistId: 'cl_work', active: true },
]

const MAPPINGS: ApprovalMapping[] = PERMIT_TYPES.map((t) => ({
  permitTypeId: t.id,
  approver: 'priya',
  issuer: 'arjun',
  validator: 'meena',
  reviewer: 'priya',
  active: true,
}))

export const DEFAULT_WORK_HOURS: WorkHours = {
  start: '07:00',
  end: '21:00',
  notifyEmployeeIds: ['emp_priya', 'emp_arjun'],
  notifyPermitPeople: true,
}

export const DEFAULT_SETTINGS: Settings = {
  workHours: DEFAULT_WORK_HOURS,
  extensionApprover: 'issuer',
  validationWindowMinutes: 60,
  expiryReminderMinutes: 30,
  maxExtensions: 2,
  showPoReference: true,
  showEhsInfo: true,
  features: {
    reject: true,
    sendBack: true,
    suspendResume: true,
    reopen: true,
    fireWatchOnClose: true,
    autoExpiry: true,
    validationWindow: true,
    extensionLimit: true,
    workHours: true,
    extensionApproval: true,
    qrCreate: true,
    vendorPhotos: true,
    vendorPhotosRequired: false,
    analytics: true,
    checklistPhotos: true,
    checklistPhotosRequired: false,
    helpdeskTickets: true,
  },
}

// ---------------------------------------------------------------------------
// Generated files (vendor and ID card photos, a sample PDF) — written to IndexedDB by the store
// ---------------------------------------------------------------------------

/** Minimal one-page PDF with a title and lines of text. */
function samplePdf(title: string, lines: string[]): string {
  const esc = (s: string) => s.replace(/[\\()]/g, (m) => '\\' + m)
  const text = [
    'BT /F1 18 Tf 60 780 Td (' + esc(title) + ') Tj ET',
    ...lines.map((l, i) => `BT /F1 11 Tf 60 ${740 - i * 20} Td (${esc(l)}) Tj ET`),
  ].join('\n')
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ]
  let out = '%PDF-1.4\n'
  const offsets: number[] = []
  objs.forEach((o, i) => {
    offsets.push(out.length)
    out += `${i + 1} 0 obj\n${o}\nendobj\n`
  })
  const xref = out.length
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offsets.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('')
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`
  return 'data:application/pdf;base64,' + btoa(out)
}

// ---------------------------------------------------------------------------
// Permits
// ---------------------------------------------------------------------------

interface Step {
  key: ActionKey
  at: number
  by?: ProfileId
  input?: ActionInput
}

function allYes(s: ChecklistSnapshot, textAnswer = 'Yes. 2 technicians, authorisation cards verified'): Record<string, ChecklistAnswer> {
  const out: Record<string, ChecklistAnswer> = {}
  for (const it of s.items) {
    if (it.answerType === 'yesno') out[it.id] = { value: 'Yes' }
    else if (it.answerType === 'text' && it.mandatory) out[it.id] = { value: textAnswer }
    else if (it.answerType === 'number' && it.mandatory) out[it.id] = { value: '1' }
  }
  return out
}

export interface SeedResult {
  masters: Masters
  settings: Settings
  permits: WorkPermit[]
  notifications: AppNotification[]
  nextRef: number
  seededOn: string
  files: [string, string][]
}

export function generateSeed(nowTs: number): SeedResult {
  const N = Math.floor(nowTs / MIN) * MIN
  const r = (minutes: number) => N + minutes * MIN
  const T = (days: number, hh: number, mm = 0) => istAt(N, days, hh, mm)
  const q15 = (ts: number) => Math.round(ts / (15 * MIN)) * (15 * MIN)

  const masters: Masters = {
    site: SITE,
    locations: LOCATIONS,
    assets: ASSETS,
    vendors: VENDORS,
    typesOfWork: TYPES_OF_WORK,
    permitTypes: PERMIT_TYPES,
    checklists: checklists(),
    mappings: MAPPINGS,
    employees: EMPLOYEES.map((e) => ({ ...e })),
  }
  const settings = structuredClone(DEFAULT_SETTINGS)
  /** Sample history is dated relative to "now" (any hour), so it is built without the site work-hours rule. */
  const historySettings: Settings = { ...settings, features: { ...settings.features, workHours: false } }
  const files: [string, string][] = []
  const notifications: AppNotification[] = []
  const permits: WorkPermit[] = []
  let n = 0

  const vendor = (id: string) => VENDORS.find((v) => v.id === id)!
  /** Sample vendor verification (person photo + ID card photo) for a completed work checklist. */
  const verificationFor = (vendorId: string, at: number): VendorVerification => {
    const v = vendor(vendorId)
    const key = v.id.replace('ven_', '')
    const idNo = 'VND-' + key.slice(0, 3).toUpperCase() + '-' + String(1000 + v.mobile.slice(-3).length * 137 + Number(v.mobile.slice(-3)))
    const personId = `seed_vendor_${key}`
    const cardId = `seed_idcard_${key}`
    if (!files.find((f) => f[0] === personId)) files.push([personId, vendorPersonSvg(v.contactPerson, v.name)], [cardId, idCardSvg(v.contactPerson, v.name, idNo)])
    return {
      personName: v.contactPerson,
      idType: 'Company ID card',
      idNumber: idNo,
      photos: [
        { id: uid('cp_'), kind: 'vendor', fileId: personId, at },
        { id: uid('cp_'), kind: 'idCard', fileId: cardId, at },
      ],
    }
  }

  function make(
    d: Partial<PermitDraft> & { assetId?: string; locationId?: string; vendorId: string; permitTypeId: string; typeOfWorkId: string },
    createdAt: number,
    steps: (p: WorkPermit) => Step[],
    expireAt?: number,
  ) {
    n += 1
    const asset = d.assetId ? ASSETS.find((a) => a.id === d.assetId) : undefined
    const v = vendor(d.vendorId)
    const draft: PermitDraft = {
      ...emptyDraft(),
      typeOfRequest: 'Normal',
      assetType: asset ? 'Equipment' : 'Space',
      vendorContact: v.contactPerson,
      vendorMobile: v.mobile,
      workers: '3',
      ...d,
      locationId: d.locationId ?? asset?.locationId ?? '',
    }
    let p = buildPermit(draft, masters, 'ravi', refFor(n), createdAt)
    for (const s of steps(p)) {
      const def = TRANSITION_BY_KEY[s.key]
      const by = s.by ?? actorFor(p, def.actor)
      const res = applyTransition(p, s.key, s.input ?? {}, by, { now: s.at, settings: historySettings })
      if (!res.ok) throw new Error(`Seed ${p.reference} ${s.key}: ${res.error}`)
      p = res.permit
      for (const to of res.notify)
        notifications.push({ id: uid('n_'), at: s.at, to, permitId: p.id, reference: p.reference, message: notificationText(p, res.log), read: true })
    }
    if (expireAt) {
      const ex = applySystemExpiry(p, expireAt, historySettings)
      if (ex) p = ex
    }
    permits.push(p)
    return p
  }

  const ready = (p: WorkPermit) => ({ answers: allYes(p.readinessChecklist) })
  const photoId = 'seed_photo_dg_room'
  files.push([photoId, samplePhotoSvg('Sample photo: DG room prepared, CO2 extinguisher at site')])
  const readyWithPhoto = (p: WorkPermit) => {
    const photoItem = p.readinessChecklist.items.find((i) => i.answerType === 'photo')
    const answers = allYes(p.readinessChecklist)
    if (photoItem) answers[photoItem.id] = { value: photoId, comment: 'Taken by fire watch before start' }
    // Proof photos on the first two critical Yes/No items
    p.readinessChecklist.items
      .filter((i) => i.critical && i.answerType === 'yesno')
      .slice(0, 2)
      .forEach((i, n) => {
        const fid = `seed_proof_${p.id}_${n}`
        files.push([fid, samplePhotoSvg(`Proof: ${i.question.length > 46 ? i.question.slice(0, 44) + '…' : i.question}`)])
        answers[i.id] = { ...answers[i.id], photos: [fid] }
      })
    return { answers }
  }
  const work = (p: WorkPermit, remarks: string, spareParts: SparePart[] = []): ActionInput => ({
    work: {
      answers: { ...allYes(p.workChecklist), ...(remarks ? { [p.workChecklist.items.find((i) => i.answerType === 'text')?.id ?? 'x']: { value: remarks } } : {}) },
      remarks,
      verification: verificationFor(p.vendorId, p.actualStart ?? p.plannedStart),
      spareParts,
    },
  })

  /** Work checklist answer "Area cleaned: No" (a facility item). */
  const notCleaned = (p: WorkPermit, input: ActionInput): ActionInput => {
    const it = p.workChecklist.items.find((i) => i.question === 'Area cleaned')
    if (it && input.work) input.work.answers[it.id] = { value: 'No', comment: 'Welding slag and primer drips left on the terrace floor' }
    return input
  }
  /** Raise a sample Helpdesk ticket on an already generated permit (keeps the status log in time order). */
  const seedTicket = (p: WorkPermit, checklist: 'readiness' | 'work', question: string, at: number) => {
    const item = (checklist === 'readiness' ? p.readinessChecklist : p.workChecklist).items.find((i) => i.question === question)
    if (!item) return
    const loc = LOCATIONS.find((l) => l.id === p.locationId)
    const res = raiseTicket(p, checklist, item, {
      number: nextTicketNumber(permits),
      at,
      byName: 'Ravi Kumar',
      byRole: roleLabel('ravi', 'requester'),
      location: loc ? `${loc.building} / ${loc.floor} / ${loc.location}` : '-',
    })
    const next = { ...res.permit, statusLog: [...res.permit.statusLog].sort((a, b) => a.at - b.at) }
    permits[permits.indexOf(p)] = next
  }

  // 1. Closed — Hot Work, full cycle with fire watch
  const methodPdf = 'seed_pdf_method'
  files.push([methodPdf, samplePdf('Method Statement - DG Room Bracket Welding', ['Vendor: BuildRight Civil Works', 'Scope: weld 4 support brackets for exhaust line', 'Hazards: sparks, fumes, hot surfaces', 'Controls: fire watch, extinguishers, screens', 'Fire watch: 45 minutes after completion'])])
  const att: Attachment = { id: uid('a_'), name: 'Method_Statement_DG_Bracket.pdf', mime: 'application/pdf', size: 1460, fileId: methodPdf }
  make(
    {
      title: 'Welding of exhaust support bracket in DG room',
      description: 'Weld four new support brackets for the DG Set 2 exhaust line, grind the welds and apply primer. The diesel day tank nearby is covered with a fire blanket.',
      assetId: 'ast_dg2',
      permitTypeId: 'pt_hot',
      typeOfWorkId: 'tow_mechanical',
      vendorId: 'ven_buildright',
      plannedStart: T(-6, 9),
      plannedEnd: T(-6, 16),
      poReference: 'PO/FM/2026/0412',
      hazards: 'Sparks and hot surfaces; diesel day tank nearby. Fire blanket over tank, 2 CO2 extinguishers.',
      attachments: [att],
    },
    T(-7, 11),
    (p) => [
      { key: 'approve', at: T(-7, 14) },
      { key: 'prepare', at: T(-6, 8, 30), input: readyWithPhoto(p) },
      { key: 'issue', at: T(-6, 8, 40) },
      { key: 'validate', at: T(-6, 8, 50) },
      { key: 'startWork', at: T(-6, 9, 5) },
      { key: 'submitWork', at: T(-6, 15, 30), input: work(p, 'Brackets welded and painted. Area cleaned.', [{ id: uid('sp_'), part: 'Welding rods E6013 (3.15 mm)', allocated: 20, used: 16 }]) },
      { key: 'close', at: T(-6, 17), input: { vendorChecked: true, fireWatch: { by: 'Senthil Kumar (BuildRight)', at: T(-6, 16, 15) }, comment: 'Area inspected, no hot spots.' } },
    ],
  )

  // 2. Rejected — Confined Space
  make(
    {
      title: 'Fire pump suction sump cleaning',
      description: 'Remove silt and debris from the fire pump suction sump and inspect the foot valve. Two workers enter the sump with a standby person at the manhole.',
      assetId: 'ast_fp',
      permitTypeId: 'pt_cs',
      typeOfWorkId: 'tow_plumbing',
      vendorId: 'ven_buildright',
      plannedStart: T(-4, 9),
      plannedEnd: T(-4, 14),
    },
    T(-5, 10),
    () => [{ key: 'reject', at: T(-5, 15), input: { comment: 'Gas detector calibration certificate has expired. Raise a new permit with a valid certificate.' } }],
  )

  // 3. Cancelled — Work at Height (after approval)
  make(
    {
      title: 'Lift 4 machine room hoist beam inspection',
      description: 'Annual load test and visual inspection of the hoist beam above Lift 4 in the machine room, working from a mobile scaffold.',
      assetId: 'ast_lift4',
      permitTypeId: 'pt_wah',
      typeOfWorkId: 'tow_mechanical',
      vendorId: 'ven_safelift',
      plannedStart: T(-2, 10),
      plannedEnd: T(-2, 16),
    },
    T(-4, 10),
    () => [
      { key: 'approve', at: T(-4, 12) },
      { key: 'cancel', at: T(-3, 9), input: { comment: 'Vendor rescheduled the visit. A new permit will be raised.' } },
    ],
  )

  // 4. Expired — Electrical, issued but never validated
  make(
    {
      title: 'Thermography scan of LT Panel B',
      description: 'Thermal imaging of the LT Panel B busbars and outgoing feeders under load to find hot spots before the planned shutdown.',
      assetId: 'ast_ltb',
      permitTypeId: 'pt_elec',
      typeOfWorkId: 'tow_electrical',
      vendorId: 'ven_spark',
      plannedStart: T(-1, 10),
      plannedEnd: T(-1, 13),
    },
    T(-2, 10),
    (p) => [
      { key: 'approve', at: T(-2, 12) },
      { key: 'prepare', at: T(-1, 9), input: ready(p) },
      { key: 'issue', at: T(-1, 9, 20) },
    ],
    T(-1, 13, 1),
  )

  // 5. Requested
  make(
    {
      title: 'AHU-03 pre-filter and bag filter replacement',
      description: 'Replace the pre-filters and bag filters in AHU-03 and clean the filter section. The AHU is switched off during the change.',
      assetId: 'ast_ahu3',
      permitTypeId: 'pt_civil',
      typeOfWorkId: 'tow_hvac',
      vendorId: 'ven_coolair',
      plannedStart: T(1, 10),
      plannedEnd: T(1, 15),
      hazards: 'Dust exposure; use N95 masks. Work inside AHU room only.',
    },
    r(-90),
    () => [],
  )

  // 6. Requested — sent back to requester
  make(
    {
      title: 'Replacement of 400 A MCCB in LT Panel B',
      description: 'Replace the faulty 400 A MCCB feeding the Tower-2 UPS in LT Panel B during a planned shutdown.',
      assetId: 'ast_ltb',
      permitTypeId: 'pt_elec',
      typeOfWorkId: 'tow_electrical',
      vendorId: 'ven_spark',
      plannedStart: T(1, 14),
      plannedEnd: T(1, 18),
    },
    r(-26 * 60),
    () => [{ key: 'sendBack', at: r(-20 * 60), input: { comment: 'Attach the single line diagram and the LOTO plan before approval.' } }],
  )

  // 7. Approved — Hot Work later today
  const s7 = q15(r(180))
  make(
    {
      title: 'Chiller 1 header pipe flange welding',
      description: 'Re-weld the leaking flange on the Chiller 1 condenser header pipe on the terrace. The cooling tower fill nearby is wetted and covered.',
      assetId: 'ast_ch1',
      permitTypeId: 'pt_hot',
      typeOfWorkId: 'tow_mechanical',
      vendorId: 'ven_coolair',
      plannedStart: s7,
      plannedEnd: s7 + 6 * HOUR,
      typeOfRequest: 'Emergency',
      hazards: 'Hot work on terrace near cooling tower fill (combustible). Fire watch mandatory.',
    },
    r(-300),
    () => [{ key: 'approve', at: r(-180), input: { comment: 'Approved as emergency. Keep the fire watch for 60 min.' } }],
  )

  // 8. Prepared
  const s8 = q15(r(120))
  make(
    {
      title: 'DG Set 2 battery bank replacement',
      description: 'Replace the 24 V starter battery bank of DG Set 2 and check the charger output after installation.',
      assetId: 'ast_dg2',
      permitTypeId: 'pt_elec',
      typeOfWorkId: 'tow_electrical',
      vendorId: 'ven_spark',
      plannedStart: s8,
      plannedEnd: s8 + 6 * HOUR,
    },
    r(-24 * 60),
    (p) => [
      { key: 'approve', at: r(-20 * 60) },
      { key: 'prepare', at: r(-40), input: ready(p) },
    ],
  )

  // 9. Issued — inside the validation window
  const s9 = q15(r(30))
  make(
    {
      title: 'Lift 4 governor rope replacement',
      description: 'Replace the worn governor rope of Lift 4 and test the safety gear. The lift is taken out of service for the work.',
      assetId: 'ast_lift4',
      permitTypeId: 'pt_wah',
      typeOfWorkId: 'tow_mechanical',
      vendorId: 'ven_safelift',
      plannedStart: s9,
      plannedEnd: s9 + 6 * HOUR,
    },
    r(-28 * 60),
    (p) => [
      { key: 'approve', at: r(-24 * 60) },
      { key: 'prepare', at: r(-120), input: ready(p) },
      { key: 'issue', at: r(-60) },
    ],
  )

  // 10. Issued — tomorrow, validation window not open yet
  make(
    {
      title: 'Fire pump suction tank internal inspection',
      description: 'Internal inspection of the drained fire pump suction tank for corrosion and sediment. Confined space entry with gas testing.',
      assetId: 'ast_fp',
      permitTypeId: 'pt_cs',
      typeOfWorkId: 'tow_plumbing',
      vendorId: 'ven_buildright',
      plannedStart: T(1, 9),
      plannedEnd: T(1, 14),
      hazards: 'Oxygen deficiency possible. 4-gas monitor, forced ventilation, tripod rescue set.',
    },
    r(-30 * 60),
    (p) => [
      { key: 'approve', at: r(-26 * 60) },
      { key: 'prepare', at: r(-180), input: ready(p) },
      { key: 'issue', at: r(-120) },
    ],
  )

  // 11. Validated
  const s11 = q15(r(-15))
  make(
    {
      title: 'AHU-03 blower motor replacement',
      description: 'Replace the 7.5 kW blower motor of AHU-03 and align the belt drive. Electrical isolation at the MCC panel is required.',
      assetId: 'ast_ahu3',
      permitTypeId: 'pt_elec',
      typeOfWorkId: 'tow_hvac',
      vendorId: 'ven_coolair',
      plannedStart: s11,
      plannedEnd: s11 + 5 * HOUR,
    },
    r(-30 * 60),
    (p) => [
      { key: 'approve', at: r(-26 * 60) },
      { key: 'prepare', at: r(-120), input: ready(p) },
      { key: 'issue', at: r(-90) },
      { key: 'validate', at: r(-30) },
    ],
  )

  // 12. Work In Progress — ends in 30 minutes (expiry reminder)
  make(
    {
      title: 'Chiller 1 refrigerant line brazing',
      description: 'Braze the leaking refrigerant line joint on Chiller 1, then pressure-test with nitrogen before recharging the gas.',
      assetId: 'ast_ch1',
      permitTypeId: 'pt_hot',
      typeOfWorkId: 'tow_hvac',
      vendorId: 'ven_coolair',
      plannedStart: r(-210),
      plannedEnd: r(30),
    },
    r(-26 * 60),
    (p) => [
      { key: 'approve', at: r(-24 * 60) },
      { key: 'prepare', at: r(-240), input: ready(p) },
      { key: 'issue', at: r(-235) },
      { key: 'validate', at: r(-225) },
      { key: 'startWork', at: r(-205) },
    ],
  )

  // 13. Work In Progress — with one extension (Space)
  const s13 = q15(r(-240))
  make(
    {
      title: 'Partition wall crack repair near workstation W-27',
      description: 'Fill and plaster the cracks in the gypsum partition near workstation W-27, then apply two coats of paint. The area is screened off.',
      locationId: 'loc_t2_02_w27',
      permitTypeId: 'pt_civil',
      typeOfWorkId: 'tow_civil',
      vendorId: 'ven_buildright',
      plannedStart: s13,
      plannedEnd: s13 + 6 * HOUR,
    },
    r(-28 * 60),
    (p) => [
      { key: 'approve', at: r(-26 * 60) },
      { key: 'prepare', at: r(-300), input: ready(p) },
      { key: 'issue', at: r(-290) },
      { key: 'validate', at: r(-260) },
      { key: 'startWork', at: r(-230) },
      {
        key: 'requestExtension',
        at: r(-70),
        input: { extend: { type: 'Current Date', typeOfRequest: 'Normal', newStart: q15(r(-60)), newEnd: q15(r(300)) }, comment: 'Curing time needed for the second coat.' },
      },
      { key: 'approveExtension', at: r(-60), input: { comment: 'Area stays screened off; OK.' } },
    ],
  )

  // 14. Pending Review — Hot Work, waiting for fire watch confirmation and closure
  const s14 = q15(r(-360))
  const p14 = make(
    {
      title: 'Terrace handrail welding repair',
      description: 'Weld the broken joints on the Utility Block terrace handrail and apply primer to the repaired sections.',
      locationId: 'loc_ub_tr_ws',
      permitTypeId: 'pt_hot',
      typeOfWorkId: 'tow_civil',
      vendorId: 'ven_buildright',
      plannedStart: s14,
      plannedEnd: s14 + 5 * HOUR,
    },
    r(-30 * 60),
    (p) => [
      { key: 'approve', at: r(-28 * 60) },
      { key: 'prepare', at: r(-420), input: ready(p) },
      { key: 'issue', at: r(-410) },
      { key: 'validate', at: r(-390) },
      { key: 'startWork', at: r(-350) },
      {
        key: 'submitWork',
        at: r(-80),
        input: notCleaned(
          p,
          work(p, 'Handrail joints welded and primer applied.', [
            { id: uid('sp_'), part: 'Welding rods E6013 (2.5 mm)', allocated: 20, used: 14 },
            { id: uid('sp_'), part: 'Grinding disc 4 inch', allocated: 4, used: 3 },
          ]),
        ),
      },
    ],
  )
  // "Area cleaned" was answered No, which raised a housekeeping ticket in Helpdesk just before submission
  seedTicket(p14, 'work', 'Area cleaned', r(-82))

  // 15. Suspended — was in progress
  const s15 = q15(r(-90))
  make(
    {
      title: 'Facade flood light replacement, east elevation',
      description: 'Replace six failed flood lights on the east facade of Tower-1 using a boom lift.',
      locationId: 'loc_t1_gf_fac',
      permitTypeId: 'pt_wah',
      typeOfWorkId: 'tow_electrical',
      vendorId: 'ven_spark',
      plannedStart: s15,
      plannedEnd: s15 + 7 * HOUR,
    },
    r(-26 * 60),
    (p) => [
      { key: 'approve', at: r(-24 * 60) },
      { key: 'prepare', at: r(-120), input: ready(p) },
      { key: 'issue', at: r(-110) },
      { key: 'validate', at: r(-100) },
      { key: 'startWork', at: r(-80) },
      { key: 'suspend', at: r(-25), input: { comment: 'Wind speed above the safe limit for work at height on the facade.' } },
    ],
  )

  notifications.sort((a, b) => b.at - a.at)
  return { masters, settings, permits, notifications, nextRef: n + 1, seededOn: dayKey(nowTs), files }
}
