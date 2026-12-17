/**
 * Excel download / template / upload for every Setup section (proposed).
 * Pure functions: what each sheet looks like, and how uploaded rows become new master data.
 * Reading and writing the .xlsx file itself is in lib/excel.ts.
 *
 * Rules: rows are matched by a key column (e.g. Employee ID). A match updates, no match adds, and rows
 * missing from the file are left alone (nothing is ever deleted). Optional blanks keep the current value.
 * Every check of the on-screen forms applies. Any error stops the whole upload.
 */
import type {
  AnswerType,
  ApprovalMapping,
  Asset,
  ChecklistItem,
  ChecklistTemplate,
  Employee,
  LocationNode,
  PermitType,
  ProfileId,
  Settings,
  TypeOfWork,
  Vendor,
  WorkHours,
} from '../types'
import type { SetupTab } from '../components/layout/nav'
import { PROFILES, PROFILE_BY_ID } from '../data/profiles'
import { uid } from '../lib/ids'
import type { Masters } from './permitDraft'
import {
  adminLockoutError,
  canDeactivateChecklist,
  checklistUsedBy,
  equipmentAt,
  mappingWarnings,
  validateAsset,
  validateChecklist,
  validateEmployee,
  validateLocation,
  validatePermitType,
  validateTimeSetting,
  validateTypeOfWork,
  validateVendor,
} from './setupRules'
import { FIELD_ROWS, TIME_ROWS, type SettingRow } from './settingRows'
import { validateWorkHours } from './workHours'

// ---------------------------------------------------------------------------
// Shapes
// ---------------------------------------------------------------------------

export interface SheetContext {
  masters: Masters
  settings: Settings
  /** Who is uploading (to warn before they lose their own Admin access) */
  profileId: ProfileId
}

/** One spreadsheet row, keyed by column. */
export type Cells = Record<string, string>

export interface SheetColumn {
  key: string
  header: string
  required?: boolean
  width: number
  /** What to enter (Instructions sheet) */
  help: string
  max?: number
  /** Written as a number instead of text */
  numeric?: boolean
  /** Allowed values: shown as a dropdown, and checked on upload (upper/lower case does not matter) */
  options?: (c: SheetContext) => string[]
  /** Values accepted on upload when wider than the dropdown (e.g. inactive records) */
  accepts?: (c: SheetContext) => string[]
  /** Tidy a typed value: capitals, digits only… */
  tidy?: (v: string) => string
  /** For reading only: written to the file, ignored on upload */
  info?: boolean
}

export interface UploadIssue {
  /** Row number in the file; 0 = the file as a whole */
  row: number
  column?: string
  message: string
}

export interface UploadChange {
  row: number
  name: string
  change: 'new' | 'updated' | 'unchanged'
  details: string[]
}

export interface UploadResult {
  changes: UploadChange[]
  errors: UploadIssue[]
  warnings: string[]
  masters: Masters
  settings: Settings
}

export interface RawRow {
  row: number
  cells: Cells
}

export interface SheetDef {
  tab: SetupTab
  /** Section name as on the Setup tab */
  title: string
  /** Worksheet name and start of the file name */
  sheet: string
  /** What one row is: "employee" */
  noun: string
  columns: SheetColumn[]
  examples: Cells[]
  notes: string[]
  /** Current master data */
  rows: (c: SheetContext) => Cells[]
  /** Rows already filled in on the template (settings lists only) */
  templateRows?: (c: SheetContext) => Cells[]
  parse: (rows: RawRow[], c: SheetContext) => UploadResult
}

// ---------------------------------------------------------------------------
// Cell helpers
// ---------------------------------------------------------------------------

const REQ = 'This field is required'
const norm = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase()
const same = (a: string, b: string) => norm(a) === norm(b)
const yn = (b?: boolean) => (b ? 'Yes' : 'No')
const act = (b?: boolean) => (b === false ? 'Inactive' : 'Active')
const onOff = (b: boolean) => (b ? 'On' : 'Off')
const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`

/** Other ways people write the fixed choices. */
const SYNONYMS: Record<string, string[]> = {
  yes: ['y', 'true', '1'],
  no: ['n', 'false', '0'],
  active: ['yes', 'y', 'true', 'on', '1'],
  inactive: ['no', 'n', 'false', 'off', '0'],
  on: ['yes', 'y', 'true', 'active', '1'],
  off: ['no', 'n', 'false', 'inactive', '0'],
  'yes / no': ['yes/no', 'yesno', 'yes or no'],
}

const pick = (value: string, options: string[]) => options.find((o) => same(o, value)) ?? options.find((o) => SYNONYMS[o.toLowerCase()]?.includes(norm(value)))

const tidyMobile = (v: string) => v.replace(/[\s()-]/g, '').replace(/^(?:\+?91|0)(?=[6-9]\d{9}$)/, '')
const upper = (v: string) => v.toUpperCase()
const lower = (v: string) => v.toLowerCase()

const STATUS: SheetColumn = { key: 'active', header: 'Status', width: 12, options: () => ['Active', 'Inactive'], help: 'Active = shown in dropdowns. Blank = Active for a new row, unchanged for an existing one.' }
const YES_NO = () => ['Yes', 'No']

interface CleanRow extends RawRow {
  /** Cells the user left blank are not in here */
  cells: Cells
}

/** Trim, tidy and check each cell against its column: required, length, allowed values. */
function cleanRows(columns: SheetColumn[], rows: RawRow[], c: SheetContext, errors: UploadIssue[]): CleanRow[] {
  const accepted = Object.fromEntries(columns.map((col) => [col.key, (col.accepts ?? col.options)?.(c)]))
  return rows.map(({ row, cells }) => {
    const out: Cells = {}
    for (const col of columns) {
      if (col.info) continue
      let v = (cells[col.key] ?? '').replace(/\s+/g, ' ').trim()
      const bad = (message: string) => errors.push({ row, column: col.header, message })
      if (!v) {
        if (col.required) bad(REQ)
        continue
      }
      if (/^#(REF!|N\/A|VALUE!|NAME\?|DIV\/0!|NUM!|NULL!)$/.test(v)) {
        bad('This cell holds an Excel error. Type the value instead of a formula')
        continue
      }
      if (col.tidy) v = col.tidy(v)
      const options = accepted[col.key]
      if (options) {
        const hit = pick(v, options)
        if (!hit) {
          bad(options.length && options.length <= 6 ? `"${v}" is not allowed. Use ${options.join(', ')}` : `"${v}" was not found. ${options.length ? 'Choose a value from the dropdown in the template' : 'Nothing to choose from yet'}`)
          continue
        }
        v = hit
      }
      if (col.max && v.length > col.max) {
        bad(`Use at most ${col.max} characters (now ${v.length})`)
        continue
      }
      out[col.key] = v
    }
    return { row, cells: out }
  })
}

/** "Status: Active → Inactive" for every column that changes. */
const differences = (columns: SheetColumn[], before: Cells, after: Cells) =>
  columns.filter((c) => !c.info && (before[c.key] ?? '') !== (after[c.key] ?? '')).map((c) => `${c.header}: ${before[c.key] || 'blank'} → ${after[c.key] || 'blank'}`)

// ---------------------------------------------------------------------------
// Lists with one row per record
// ---------------------------------------------------------------------------

interface ListSpec<T> {
  key: string
  list: (m: Masters) => T[]
  put: (m: Masters, list: T[]) => Masters
  toCells: (t: T, c: SheetContext) => Cells
  /** Values for the optional columns of a new record */
  defaults: Cells
  build: (cells: Cells, current: T | undefined, c: SheetContext) => T
  /** The form's own checks, run once all rows are applied. Keys are column keys. */
  check: (t: T, next: Masters, current: T | undefined) => Partial<Record<string, string>>
  warn?: (t: T, current: T | undefined, c: SheetContext) => string[]
  /** Runs last: extra changes or a whole-file error */
  finish?: (next: Masters, added: T[], c: SheetContext) => { masters?: Masters; error?: string; warnings?: string[] }
}

function listParser<T>(columns: SheetColumn[], spec: ListSpec<T>) {
  return (rows: RawRow[], c: SheetContext): UploadResult => {
    const errors: UploadIssue[] = []
    const warnings: string[] = []
    const changes: UploadChange[] = []
    const seen = new Map<string, number>()
    const keyHeader = columns.find((x) => x.key === spec.key)!.header
    const list = [...spec.list(c.masters)]
    const before = new Map(list.map((t, i) => [norm(spec.toCells(t, c)[spec.key]), i] as const))
    const touched: { row: number; name: string; item: T; current?: T }[] = []
    const added: T[] = []

    for (const { row, cells } of cleanRows(columns, rows, c, errors)) {
      const key = cells[spec.key]
      if (!key) continue
      if (seen.has(norm(key))) {
        errors.push({ row, column: keyHeader, message: `"${key}" is also in row ${seen.get(norm(key))}. Keep one row for each` })
        continue
      }
      seen.set(norm(key), row)
      // A row with a bad cell is reported above; the remaining checks need complete rows
      if (errors.some((e) => e.row === row)) continue
      const at = before.get(norm(key))
      const current = at === undefined ? undefined : list[at]
      const base = current ? spec.toCells(current, c) : spec.defaults
      const full = { ...base, ...cells, ...(current ? { [spec.key]: base[spec.key] } : {}) }
      const item = spec.build(full, current, c)
      const details = current ? differences(columns, base, full) : []
      if (current && !details.length) {
        changes.push({ row, name: base[spec.key], change: 'unchanged', details })
        continue
      }
      changes.push({ row, name: full[spec.key], change: current ? 'updated' : 'new', details })
      touched.push({ row, name: full[spec.key], item, current })
      if (at === undefined) {
        list.push(item)
        added.push(item)
      } else list[at] = item
    }

    let masters = spec.put(c.masters, list)
    for (const t of touched) {
      const found = spec.check(t.item, masters, t.current)
      for (const [k, message] of Object.entries(found)) if (message) errors.push({ row: t.row, column: columns.find((x) => x.key === k)?.header, message })
      for (const w of spec.warn?.(t.item, t.current, c) ?? []) warnings.push(`${t.name}: ${w}`)
    }
    const end = spec.finish?.(masters, added, c)
    if (end?.error) errors.push({ row: 0, message: end.error })
    if (end?.warnings) warnings.push(...end.warnings)
    masters = end?.masters ?? masters
    return { changes, errors: errors.sort((a, b) => a.row - b.row), warnings, masters, settings: c.settings }
  }
}

const listSheet = <T>(d: Omit<SheetDef, 'parse' | 'rows'> & { spec: ListSpec<T>; order?: (a: T, b: T) => number }): SheetDef => {
  const { spec, order, ...def } = d
  return {
    ...def,
    rows: (c) => (order ? [...spec.list(c.masters)].sort(order) : spec.list(c.masters)).map((t) => spec.toCells(t, c)),
    parse: listParser(def.columns, spec),
  }
}

// ---------- Employees ----------
const employees = listSheet<Employee>({
  tab: 'employees',
  title: 'Employees & Access',
  sheet: 'Employees',
  noun: 'employee',
  columns: [
    { key: 'employeeId', header: 'Employee ID', required: true, width: 16, max: 20, tidy: upper, help: 'Unique ID: 3 to 20 letters, numbers or dashes. Used to match existing employees.' },
    { key: 'name', header: 'Full Name', required: true, width: 26, max: 60, help: 'First and last name.' },
    { key: 'designation', header: 'Designation', required: true, width: 24, max: 50, help: 'Job title on site.' },
    { key: 'email', header: 'Email ID', required: true, width: 32, max: 80, tidy: lower, help: 'Work email. Each employee needs a different one.' },
    { key: 'mobile', header: 'Mobile No', required: true, width: 16, tidy: tidyMobile, help: '10-digit mobile number. +91 and spaces are removed.' },
    { key: 'access', header: 'Access', width: 12, options: () => ['Admin', 'Normal'], help: 'Admin can open Setup; Normal does permit work only. Blank = Normal for a new employee.' },
    { ...STATUS, help: 'Active = can be picked in forms. Inactive = left the site. Blank = Active for a new employee, unchanged for an existing one.' },
  ],
  examples: [
    { employeeId: 'S00410201', name: 'Neha Kulkarni', designation: 'Facility Executive', email: 'neha.kulkarni@democlient.com', mobile: '9840011122', access: 'Normal', active: 'Active' },
    { employeeId: 'S00410202', name: 'Rohan Das', designation: 'Electrical Technician', email: 'rohan.das@democlient.com', mobile: '9840011133', access: 'Normal', active: 'Active' },
  ],
  notes: ['Demo profiles (Ravi, Priya, Arjun, Meena) have fixed names and contact details and are always active; only their Access can be changed.', 'At least one demo profile must keep Admin access.'],
  order: (a, b) => Number(!!b.profileId) - Number(!!a.profileId) || a.name.localeCompare(b.name),
  spec: {
    key: 'employeeId',
    list: (m) => m.employees,
    put: (m, list) => ({ ...m, employees: list }),
    toCells: (e) => ({ employeeId: e.employeeId, name: e.name, designation: e.designation, email: e.email, mobile: e.mobile, access: e.access === 'admin' ? 'Admin' : 'Normal', active: act(e.active) }),
    defaults: { access: 'Normal', active: 'Active' },
    build: (x, cur) => ({ ...(cur ?? { id: uid('emp_') }), employeeId: x.employeeId, name: x.name, designation: x.designation, email: x.email, mobile: x.mobile, access: x.access === 'Admin' ? 'admin' : 'normal', active: x.active === 'Active' }),
    check: (e, next, cur) => {
      const errs: Partial<Record<string, string>> = { ...validateEmployee(e, next, e.id) }
      if (cur?.profileId) {
        for (const k of ['name', 'designation', 'email', 'mobile'] as const) if (e[k] !== cur[k]) errs[k] = `Fixed for demo profiles: keep "${cur[k]}"`
        if (!e.active) errs.active = 'Demo profiles are always active'
      }
      return errs
    },
    warn: (e, cur, c) => (cur?.profileId === c.profileId && cur.access === 'admin' && e.access !== 'admin' ? ['this is you. After the upload you can no longer open Setup.'] : []),
    finish: (m) => ({ error: adminLockoutError(m.employees) ?? undefined }),
  },
})

// ---------- Approval mapping ----------
const SLOTS = ['approver', 'issuer', 'validator', 'reviewer'] as const
const people = () => PROFILES.map((p) => p.name)
const personId = (name: string) => PROFILES.find((p) => p.name === name)!.id
const mapCells = (x: ApprovalMapping, m: Masters): Cells => ({
  type: m.permitTypes.find((t) => t.id === x.permitTypeId)?.name ?? '',
  ...Object.fromEntries(SLOTS.map((s) => [s, PROFILE_BY_ID[x[s]].name])),
  active: act(x.active),
})

const mapping = listSheet<ApprovalMapping>({
  tab: 'mapping',
  title: 'Approval Mapping',
  sheet: 'Approval Mapping',
  noun: 'mapping',
  columns: [
    { key: 'type', header: 'Nature of Work', required: true, width: 24, options: (c) => c.masters.permitTypes.map((t) => t.name), help: 'Must already be in Setup › Nature of Work.' },
    { key: 'approver', header: 'Approver', required: true, width: 18, options: people, help: 'Approves the request.' },
    { key: 'issuer', header: 'Issuer', required: true, width: 18, options: people, help: 'Issues the permit (usually HSE).' },
    { key: 'validator', header: 'Validator', required: true, width: 18, options: people, help: 'Checks the site before work starts.' },
    { key: 'reviewer', header: 'Reviewer', required: true, width: 18, options: people, help: 'Reviews and closes the permit.' },
    { ...STATUS, help: 'Inactive = new permits of this kind cannot be created. Blank = Active for a new row, unchanged for an existing one.' },
  ],
  examples: [{ type: 'Hot Work', approver: 'Priya Menon', issuer: 'Arjun Rao', validator: 'Meena Iyer', reviewer: 'Priya Menon', active: 'Active' }],
  notes: ['In this demo only the four demo profiles can be chosen, so that every step can be played.', 'Permits that already exist keep their people.'],
  spec: {
    key: 'type',
    list: (m) => m.mappings,
    put: (m, list) => ({ ...m, mappings: list }),
    toCells: (x, c) => mapCells(x, c.masters),
    defaults: { active: 'Active' },
    build: (x, cur, c) => ({
      permitTypeId: cur?.permitTypeId ?? c.masters.permitTypes.find((t) => t.name === x.type)!.id,
      approver: personId(x.approver),
      issuer: personId(x.issuer),
      validator: personId(x.validator),
      reviewer: personId(x.reviewer),
      active: x.active === 'Active',
    }),
    check: () => ({}),
    warn: (x, cur) => [...mappingWarnings(x), ...(cur?.active && !x.active ? ['new permits of this kind cannot be created while the mapping is inactive.'] : [])],
  },
})

// ---------- Nature of work ----------
const checklistNames = (kind: 'readiness' | 'work', activeOnly: boolean) => (c: SheetContext) =>
  c.masters.checklists.filter((x) => x.kind === kind && (x.active || !activeOnly)).map((x) => x.name)

const natureOfWork = listSheet<PermitType>({
  tab: 'permit-type',
  title: 'Nature of Work',
  sheet: 'Nature of Work',
  noun: 'nature of work',
  columns: [
    { key: 'name', header: 'Nature of Work', required: true, width: 24, max: 50, help: 'Name of the permit type. Used to match existing ones.' },
    { key: 'hours', header: 'Max Duration (hours)', required: true, width: 20, numeric: true, help: 'Whole hours between 1 and 24.' },
    { key: 'fire', header: 'Fire Watch Required', required: true, width: 20, options: YES_NO, help: 'Yes = fire watch details are needed to close the permit.' },
    { key: 'readiness', header: 'Readiness Checklist', required: true, width: 34, options: checklistNames('readiness', true), accepts: checklistNames('readiness', false), help: 'An active readiness checklist from Setup › Checklists.' },
    { key: 'work', header: 'Work Checklist', required: true, width: 34, options: checklistNames('work', true), accepts: checklistNames('work', false), help: 'An active work checklist from Setup › Checklists.' },
    { ...STATUS, help: 'Active = offered on Create Work Permit. Blank = Active for a new row, unchanged for an existing one.' },
  ],
  examples: [{ name: 'Excavation', hours: '8', fire: 'No', readiness: 'Civil and Others Readiness Checklist', work: 'Work Permit Checklist', active: 'Active' }],
  notes: ['Upload new checklists first (Setup › Checklists), then link them here.', 'A new nature of work gets the default approval mapping: Priya approves and reviews, Arjun issues, Meena validates.', 'Permits that already exist keep their checklists and limits.'],
  spec: {
    key: 'name',
    list: (m) => m.permitTypes,
    put: (m, list) => ({ ...m, permitTypes: list }),
    toCells: (t, c) => ({
      name: t.name,
      hours: String(t.maxDurationHours),
      fire: yn(t.fireWatchRequired),
      readiness: c.masters.checklists.find((x) => x.id === t.readinessChecklistId)?.name ?? '',
      work: c.masters.checklists.find((x) => x.id === t.workChecklistId)?.name ?? '',
      active: act(t.active),
    }),
    defaults: { active: 'Active' },
    build: (x, cur, c) => ({
      ...(cur ?? { id: uid('pt_') }),
      name: x.name,
      maxDurationHours: Number(x.hours),
      fireWatchRequired: x.fire === 'Yes',
      readinessChecklistId: c.masters.checklists.find((l) => l.name === x.readiness)!.id,
      workChecklistId: c.masters.checklists.find((l) => l.name === x.work)!.id,
      active: x.active === 'Active',
    }),
    check: (t, next) => {
      const e = validatePermitType(t, next, t.id)
      return { name: e.name, hours: e.maxDurationHours, readiness: e.readinessChecklistId, work: e.workChecklistId }
    },
    warn: (t, cur) => (cur?.fireWatchRequired && !t.fireWatchRequired ? ['fire watch will no longer be required at closure (safety control).'] : []),
    finish: (m, added) => ({
      masters: added.length ? { ...m, mappings: [...m.mappings, ...added.map((t): ApprovalMapping => ({ permitTypeId: t.id, approver: 'priya', issuer: 'arjun', validator: 'meena', reviewer: 'priya', active: true }))] } : m,
    }),
  },
})

// ---------- Type of work ----------
const typeOfWork = listSheet<TypeOfWork>({
  tab: 'type-of-work',
  title: 'Type of Work',
  sheet: 'Type of Work',
  noun: 'type of work',
  columns: [{ key: 'name', header: 'Type of Work', required: true, width: 30, max: 40, help: 'The trade doing the job. Used to match existing ones.' }, STATUS],
  examples: [{ name: 'Fire Fighting', active: 'Active' }, { name: 'Housekeeping', active: 'Active' }],
  notes: [],
  spec: {
    key: 'name',
    list: (m) => m.typesOfWork,
    put: (m, list) => ({ ...m, typesOfWork: list }),
    toCells: (t) => ({ name: t.name, active: act(t.active) }),
    defaults: { active: 'Active' },
    build: (x, cur) => ({ ...(cur ?? { id: uid('tow_') }), name: x.name, active: x.active === 'Active' }),
    check: (t, next) => ({ name: validateTypeOfWork(t.name, next, t.id) ?? undefined }),
  },
})

// ---------- Locations ----------
const locations = listSheet<LocationNode>({
  tab: 'locations',
  title: 'Locations',
  sheet: 'Locations',
  noun: 'location',
  columns: [
    { key: 'location', header: 'Location Code', required: true, width: 22, max: 30, tidy: upper, help: 'Short unique room or area code. Used to match existing locations.' },
    { key: 'building', header: 'Building', required: true, width: 22, max: 40, help: 'Type it the same way every time, so rooms are grouped under one building.' },
    { key: 'floor', header: 'Floor', required: true, width: 18, max: 40, help: 'For example Ground Floor, 3rd Floor, Terrace.' },
    { key: 'block', header: 'Block', width: 14, max: 20, help: 'Optional. Blank = NA for a new location.' },
    STATUS,
  ],
  examples: [{ location: 'T3-03-ELR-01', building: 'Tower-3', floor: '3rd Floor', block: 'NA', active: 'Active' }],
  notes: ['A location with active equipment cannot be made inactive: move or deactivate the equipment first.'],
  order: (a, b) => a.building.localeCompare(b.building) || a.floor.localeCompare(b.floor) || a.location.localeCompare(b.location),
  spec: {
    key: 'location',
    list: (m) => m.locations,
    put: (m, list) => ({ ...m, locations: list }),
    toCells: (l) => ({ location: l.location, building: l.building, floor: l.floor, block: l.block, active: act(l.active) }),
    defaults: { block: 'NA', active: 'Active' },
    build: (x, cur) => ({ ...(cur ?? { id: uid('loc_') }), location: x.location, building: x.building, floor: x.floor, block: x.block, active: x.active === 'Active' }),
    check: (l, next) => {
      const errs: Partial<Record<string, string>> = { ...validateLocation(l, next, l.id) }
      const busy = l.active === false ? equipmentAt(l.id, next) : []
      if (busy.length) errs.active = `Active equipment is installed here (${busy.map((a) => a.name).join(', ')}). Move or deactivate it first`
      return errs
    },
  },
})

// ---------- Equipment ----------
const equipment = listSheet<Asset>({
  tab: 'equipment',
  title: 'Equipment',
  sheet: 'Equipment',
  noun: 'equipment item',
  columns: [
    { key: 'name', header: 'Equipment Name', required: true, width: 26, max: 50, help: 'The name technicians use, with its number. Used to match existing equipment.' },
    { key: 'category', header: 'Category', required: true, width: 22, max: 40, help: 'For example HVAC, Electrical, Power.' },
    {
      key: 'location',
      header: 'Location Code',
      required: true,
      width: 22,
      options: (c) => c.masters.locations.filter((l) => l.active !== false).map((l) => l.location),
      accepts: (c) => c.masters.locations.map((l) => l.location),
      help: 'Must already be in Setup › Locations and be active.',
    },
    STATUS,
  ],
  examples: [{ name: 'AHU-07', category: 'HVAC', location: 'T1-05-AHU-R3', active: 'Active' }],
  notes: ['Upload new locations first (Setup › Locations), then the equipment in them.'],
  order: (a, b) => a.name.localeCompare(b.name),
  spec: {
    key: 'name',
    list: (m) => m.assets,
    put: (m, list) => ({ ...m, assets: list }),
    toCells: (a, c) => ({ name: a.name, category: a.category, location: c.masters.locations.find((l) => l.id === a.locationId)?.location ?? '', active: act(a.active) }),
    defaults: { active: 'Active' },
    build: (x, cur, c) => ({ ...(cur ?? { id: uid('ast_') }), name: x.name, category: x.category, locationId: c.masters.locations.find((l) => l.location === x.location)!.id, active: x.active === 'Active' }),
    check: (a, next) => {
      const e = validateAsset(a, next, a.id)
      const off = a.active !== false && next.locations.find((l) => l.id === a.locationId)?.active === false
      return { name: e.name, category: e.category, location: e.locationId ?? (off ? 'This location is inactive' : undefined) }
    },
  },
})

// ---------- Vendors ----------
const vendors = listSheet<Vendor>({
  tab: 'vendors',
  title: 'Vendors',
  sheet: 'Vendors',
  noun: 'vendor',
  columns: [
    { key: 'name', header: 'Vendor Name', required: true, width: 30, max: 60, help: 'Company name. Used to match existing vendors.' },
    { key: 'contactPerson', header: 'Contact Person', required: true, width: 24, max: 50, help: "The vendor's supervisor on site." },
    { key: 'mobile', header: 'Contact Mobile', required: true, width: 16, tidy: tidyMobile, help: '10-digit mobile number. +91 and spaces are removed.' },
    STATUS,
  ],
  examples: [{ name: 'Shield Fire Systems', contactPerson: 'Ramesh Kumar', mobile: '9884055512', active: 'Active' }],
  notes: [],
  order: (a, b) => a.name.localeCompare(b.name),
  spec: {
    key: 'name',
    list: (m) => m.vendors,
    put: (m, list) => ({ ...m, vendors: list }),
    toCells: (v) => ({ name: v.name, contactPerson: v.contactPerson, mobile: v.mobile, active: act(v.active) }),
    defaults: { active: 'Active' },
    build: (x, cur) => ({ ...(cur ?? { id: uid('ven_') }), name: x.name, contactPerson: x.contactPerson, mobile: x.mobile, active: x.active === 'Active' }),
    check: (v, next) => validateVendor(v, next, v.id),
  },
})

// ---------------------------------------------------------------------------
// Checklists: one row per question
// ---------------------------------------------------------------------------

const ANSWER: [AnswerType, string][] = [
  ['yesno', 'Yes / No'],
  ['text', 'Text'],
  ['number', 'Number'],
  ['photo', 'Photo'],
]
const byOrder = (a: ChecklistItem, b: ChecklistItem) => a.order - b.order

const itemCells = (i: ChecklistItem): Cells => ({ answer: ANSWER.find((a) => a[0] === i.answerType)![1], mandatory: yn(i.mandatory), critical: yn(i.critical), helpdesk: yn(i.helpdesk) })

const CHECKLIST_COLUMNS: SheetColumn[] = [
  { key: 'name', header: 'Checklist Name', required: true, width: 34, max: 60, help: 'Repeat it on every row of the same checklist. Used to match existing checklists.' },
  { key: 'kind', header: 'Checklist Type', required: true, width: 16, options: () => ['Readiness', 'Work'], help: 'Readiness = before work is issued. Work = when the job is finished.' },
  { key: 'active', header: 'Checklist Status', width: 16, options: () => ['Active', 'Inactive'], help: 'Same on every row of a checklist. Blank = Active for a new checklist, unchanged for an existing one.' },
  { key: 'question', header: 'Question', required: true, width: 60, max: 160, help: 'One question per row, in the order people should answer them.' },
  { key: 'answer', header: 'Answer Type', width: 14, options: () => ANSWER.map((a) => a[1]), help: 'Blank = Yes / No for a new question.' },
  { key: 'mandatory', header: 'Mandatory', width: 12, options: YES_NO, help: 'Must be answered. Critical questions are always mandatory. Blank = Yes for a new question.' },
  { key: 'critical', header: 'Critical', width: 12, options: YES_NO, help: 'Yes = a "No" answer stops the permit. Yes / No questions only. Blank = No for a new question.' },
  { key: 'helpdesk', header: 'Helpdesk', width: 12, options: YES_NO, help: 'Yes = facility item (cleaning, safety precautions) that can go on a Helpdesk ticket. Yes / No questions only. Blank = No for a new question.' },
]

function parseChecklists(rows: RawRow[], c: SheetContext): UploadResult {
  const errors: UploadIssue[] = []
  const warnings: string[] = []
  const changes: UploadChange[] = []
  const groups = new Map<string, CleanRow[]>()
  for (const r of cleanRows(CHECKLIST_COLUMNS, rows, c, errors)) {
    if (!r.cells.name) continue
    const k = norm(r.cells.name)
    groups.set(k, [...(groups.get(k) ?? []), r])
  }
  const list = [...c.masters.checklists]
  const touched: { first: CleanRow; rows: CleanRow[]; item: ChecklistTemplate; current?: ChecklistTemplate }[] = []

  for (const [k, group] of groups) {
    const first = group[0]
    const at = list.findIndex((x) => norm(x.name) === k)
    const current = at < 0 ? undefined : list[at]
    // Type and status belong to the whole checklist
    for (const [key, header] of [['kind', 'Checklist Type'], ['active', 'Checklist Status']] as const) {
      const set = group.filter((r) => r.cells[key])
      const odd = set.find((r) => r.cells[key] !== set[0].cells[key])
      if (odd) errors.push({ row: odd.row, column: header, message: `Row ${set[0].row} says "${set[0].cells[key]}" for the same checklist. Use one value on all its rows` })
    }
    const seen = new Map<string, number>()
    for (const r of group) {
      const q = r.cells.question && norm(r.cells.question)
      if (!q) continue
      if (seen.has(q)) errors.push({ row: r.row, column: 'Question', message: `Same question as row ${seen.get(q)}` })
      else seen.set(q, r.row)
    }
    if (group.some((r) => errors.some((e) => e.row === r.row))) continue

    const old = [...(current?.items ?? [])].sort(byOrder)
    const details: string[] = []
    const items = group.map((r): ChecklistItem => {
      const was = old.find((i) => same(i.question, r.cells.question))
      const base = was ? itemCells(was) : { answer: 'Yes / No', mandatory: 'Yes', critical: 'No', helpdesk: 'No' }
      const x = { ...base, ...r.cells }
      const answerType = ANSWER.find((a) => a[1] === x.answer)![0]
      if (answerType !== 'yesno') {
        // A kept "Yes" from before is dropped with the type change; one typed in the file is a mistake
        for (const [key, header] of [['critical', 'Critical'], ['helpdesk', 'Helpdesk']] as const) {
          if (r.cells[key] === 'Yes') errors.push({ row: r.row, column: header, message: 'Only Yes / No questions can be marked Yes here' })
          x[key] = 'No'
        }
      }
      if (x.critical === 'Yes') x.mandatory = 'Yes'
      const now: ChecklistItem = { id: was?.id ?? uid('ci_'), question: was?.question ?? x.question, answerType, mandatory: x.mandatory === 'Yes', critical: x.critical === 'Yes', helpdesk: x.helpdesk === 'Yes', order: 0 }
      if (was) {
        const diff = differences(CHECKLIST_COLUMNS.filter((col) => col.key in base), base, itemCells(now))
        if (diff.length) details.push(`"${was.question}" ${diff.join(', ')}`)
        if (was.critical && !now.critical) warnings.push(`${current!.name}: "${was.question}" is no longer critical, so a "No" will not stop the permit (safety control).`)
      } else if (current) details.push(`New question: "${now.question}"`)
      return now
    })

    // The file sets the order only when it holds every current question; otherwise new ones go to the end
    const missing = old.filter((i) => !items.some((x) => x.id === i.id))
    const ordered = missing.length ? [...old.map((i) => items.find((x) => x.id === i.id) ?? i), ...items.filter((x) => !old.some((i) => i.id === x.id))] : items
    const keptOrder = ordered.filter((x) => old.some((i) => i.id === x.id)).map((x) => x.id)
    if (current && keptOrder.join() !== old.map((i) => i.id).join()) details.push('Question order changed')

    const kind = first.cells.kind === 'Work' ? 'work' : 'readiness'
    const statusCell = group.find((r) => r.cells.active)?.cells.active
    const active = statusCell ? statusCell === 'Active' : (current?.active ?? true)
    if (current && kind !== current.kind) details.push(`Checklist Type: ${current.kind === 'work' ? 'Work' : 'Readiness'} → ${first.cells.kind}`)
    if (current && active !== current.active) details.push(`Checklist Status: ${act(current.active)} → ${act(active)}`)
    const item: ChecklistTemplate = { id: current?.id ?? uid('cl_'), name: current?.name ?? first.cells.name, kind, active, items: ordered.map((i, n) => ({ ...i, order: n + 1 })) }
    if (current && !details.length) {
      changes.push({ row: first.row, name: current.name, change: 'unchanged', details })
      continue
    }
    changes.push({ row: first.row, name: item.name, change: current ? 'updated' : 'new', details: current ? details : [plural(items.length, 'question')] })
    touched.push({ first, rows: group, item, current })
    if (at < 0) list.push(item)
    else list[at] = item
  }

  const masters = { ...c.masters, checklists: list }
  for (const t of touched) {
    const e = validateChecklist(t.item, masters, t.item.id)
    if (e.name) errors.push({ row: t.first.row, column: 'Checklist Name', message: e.name })
    if (e.general) errors.push({ row: t.first.row, message: e.general })
    if (e.warning) warnings.push(`${t.item.name}: ${e.warning}`)
    if (t.current) {
      const used = checklistUsedBy(t.current.id, masters)
      if (t.item.kind !== t.current.kind && used.length) errors.push({ row: t.first.row, column: 'Checklist Type', message: `Cannot change: used by ${used.map((x) => x.name).join(', ')}` })
      const block = t.current.active && !t.item.active ? canDeactivateChecklist(t.current.id, masters) : null
      if (block) errors.push({ row: t.first.row, column: 'Checklist Status', message: block })
    }
  }
  return { changes, errors: errors.sort((a, b) => a.row - b.row), warnings, masters, settings: c.settings }
}

const checklists: SheetDef = {
  tab: 'checklist',
  title: 'Checklists',
  sheet: 'Checklists',
  noun: 'checklist',
  columns: CHECKLIST_COLUMNS,
  examples: [
    { name: 'Excavation Readiness', kind: 'Readiness', active: 'Active', question: 'Underground services located and marked', answer: 'Yes / No', mandatory: 'Yes', critical: 'Yes', helpdesk: 'No' },
    { name: 'Excavation Readiness', kind: 'Readiness', active: 'Active', question: 'Area barricaded', answer: 'Yes / No', mandatory: 'Yes', critical: 'Yes', helpdesk: 'Yes' },
    { name: 'Excavation Readiness', kind: 'Readiness', active: 'Active', question: 'Depth of excavation (m)', answer: 'Number', mandatory: 'No', critical: 'No', helpdesk: 'No' },
  ],
  notes: [
    'One row per question. Repeat the checklist name, type and status on each row.',
    'Questions are matched by their text. Changing the text adds a new question; to reword or delete a question, use Edit on the Checklists screen.',
    'To change the order, keep all current questions of the checklist in the file. Otherwise new questions are added at the end.',
    'After adding a checklist, link it to a Nature of Work. Permits that already exist keep their copy.',
  ],
  rows: (c) => c.masters.checklists.flatMap((l) => [...l.items].sort(byOrder).map((i) => ({ name: l.name, kind: l.kind === 'work' ? 'Work' : 'Readiness', active: act(l.active), question: i.question, ...itemCells(i) }))),
  parse: parseChecklists,
}

// ---------------------------------------------------------------------------
// Time Rules and Field Configuration: a fixed list of settings
// ---------------------------------------------------------------------------

interface SettingSpec {
  name: string
  help: string
  safety?: boolean
  isOn?: (s: Settings) => boolean
  setOn?: (s: Settings, on: boolean) => Settings
  value?: (s: Settings, m: Masters) => string
  /** Returns the new settings, or an error message */
  setValue?: (s: Settings, v: string, m: Masters) => Settings | string
}

const switchOf = (r: SettingRow): Pick<SettingSpec, 'isOn' | 'setOn'> =>
  r.feature
    ? { isOn: (s) => s.features[r.feature!], setOn: (s, on) => ({ ...s, features: { ...s.features, [r.feature!]: on } }) }
    : r.setting
      ? { isOn: (s) => s[r.setting!], setOn: (s, on) => ({ ...s, [r.setting!]: on }) }
      : {}

const withHours = (s: Settings, w: Partial<WorkHours>): Settings => ({ ...s, workHours: { ...s.workHours, ...w } })

/** "7:30" -> "07:30"; the screen offers quarter hours, plus 23:59 as the latest end. */
function quarterHour(v: string, end: boolean): string | null {
  // Excel can hand over a time as a fraction of the day: 0.3125 = 07:30
  if (/^0?\.\d+$/.test(v)) {
    const mins = Math.round(Number(v) * 1440)
    v = `${Math.floor(mins / 60)}:${String(mins % 60).padStart(2, '0')}`
  }
  const m = v.match(/^(\d{1,2})[:.](\d{2})(?::00)?$/)
  if (!m || +m[1] > 23 || +m[2] > 59) return null
  const t = `${m[1].padStart(2, '0')}:${m[2]}`
  return +m[2] % 15 === 0 || (end && t === '23:59') ? t : null
}

const timeValue = (key: 'start' | 'end') => (s: Settings, v: string) => {
  const t = quarterHour(v, key === 'end')
  return t ? withHours(s, { [key]: t }) : 'Use 24-hour hh:mm in quarter hours, for example 07:00 or 18:30'
}

const row = (key: string) => TIME_ROWS.find((r) => r.key === key)!
const switchSpec = (r: SettingRow, help: string): SettingSpec => ({ name: r.name, help, safety: r.safety, ...switchOf(r) })
const minutes = (key: string, what: string): SettingSpec => {
  const r = row(key)
  return {
    ...switchSpec(r, what),
    value: (s) => String(s[r.edit!]),
    setValue: (s, v) => {
      const n = /^\d+(\.0+)?$/.test(v) ? Number(v) : NaN
      return validateTimeSetting(r.edit!, n) ?? { ...s, [r.edit!]: n }
    },
  }
}

const TIME_SPECS: SettingSpec[] = [
  switchSpec(row('workHours'), 'On or Off. Permits must start and end on the same day inside the hours below.'),
  { name: 'Site work hours: start', help: 'Value: 24-hour time in quarter hours, e.g. 07:00', value: (s) => s.workHours.start, setValue: timeValue('start') },
  { name: 'Site work hours: end', help: 'Value: 24-hour time in quarter hours, e.g. 19:00', value: (s) => s.workHours.end, setValue: timeValue('end') },
  {
    name: 'Site work hours: people to alert',
    help: 'Value: Employee IDs separated by commas, e.g. S00410007, S00410051',
    value: (s, m) => s.workHours.notifyEmployeeIds.map((id) => m.employees.find((e) => e.id === id)?.employeeId).filter(Boolean).join(', '),
    setValue: (s, v, m) => {
      const ids: string[] = []
      for (const part of v.split(/[,;]/).map((x) => x.trim()).filter(Boolean)) {
        const e = m.employees.find((x) => same(x.employeeId, part))
        if (!e) return `Employee ID "${part}" was not found`
        if (!e.active && !s.workHours.notifyEmployeeIds.includes(e.id)) return `${e.name} (${part}) is inactive`
        if (!ids.includes(e.id)) ids.push(e.id)
      }
      return withHours(s, { notifyEmployeeIds: ids })
    },
  },
  {
    name: 'Site work hours: also alert requester and issuer',
    help: 'Value: Yes or No',
    value: (s) => yn(s.workHours.notifyPermitPeople),
    setValue: (s, v) => {
      const hit = pick(v, YES_NO())
      return hit ? withHours(s, { notifyPermitPeople: hit === 'Yes' }) : 'Use Yes or No'
    },
  },
  {
    ...switchSpec(row('extensionApproval'), 'On or Off. Value: who decides, Issuer or Approver'),
    value: (s) => (s.extensionApprover === 'approver' ? 'Approver' : 'Issuer'),
    setValue: (s, v) => {
      const hit = pick(v, ['Issuer', 'Approver'])
      return hit ? { ...s, extensionApprover: hit === 'Approver' ? 'approver' : 'issuer' } : 'Use Issuer or Approver'
    },
  },
  minutes('validation', 'On or Off. Value: minutes before planned start, 0 to 240'),
  minutes('reminder', 'Value: minutes before planned end, 5 to 240. Always on'),
  minutes('extensions', 'On or Off. Value: extensions per permit, 1 to 5'),
  switchSpec(row('expiry'), 'On or Off. Not-started permits expire at planned end'),
]

const FIELD_SPECS: SettingSpec[] = FIELD_ROWS.map((r) => switchSpec(r, r.details({} as Settings, [])))

function settingsSheet(d: Pick<SheetDef, 'tab' | 'title' | 'sheet' | 'noun' | 'examples'> & { specs: SettingSpec[]; notes: string[] }): SheetDef {
  const { specs, ...def } = d
  const hasValues = specs.some((x) => x.value)
  const columns: SheetColumn[] = [
    { key: 'name', header: 'Setting', required: true, width: 46, options: () => specs.map((x) => x.name), help: 'Already filled in. Do not change the names; delete rows you do not need.' },
    { key: 'on', header: 'Switch', width: 12, options: () => ['On', 'Off'], help: 'On or Off. Blank = keep the current choice.' },
    ...(hasValues ? [{ key: 'value', header: 'Value', width: 28, help: 'See "What to enter" on each row. Blank = keep the current value.' }] : []),
    { key: 'info', header: hasValues ? 'What to enter' : 'What it does', width: 90, info: true, help: 'For reading only; ignored on upload.' },
  ]
  const toCells = (x: SettingSpec, c: SheetContext): Cells => ({ name: x.name, on: x.isOn ? onOff(x.isOn(c.settings)) : '', value: x.value?.(c.settings, c.masters) ?? '', info: x.help })
  return {
    ...def,
    columns,
    rows: (c) => specs.map((x) => toCells(x, c)),
    templateRows: () => specs.map((x) => ({ name: x.name, info: x.help })),
    parse: (rows, c) => {
      const errors: UploadIssue[] = []
      const warnings: string[] = []
      const changes: UploadChange[] = []
      const seen = new Map<string, number>()
      let settings = c.settings
      for (const { row, cells } of cleanRows(columns, rows, c, errors)) {
        const spec = specs.find((x) => x.name === cells.name)
        if (!spec) continue
        if (seen.has(spec.name)) {
          errors.push({ row, column: 'Setting', message: `Also in row ${seen.get(spec.name)}. Keep one row for each setting` })
          continue
        }
        seen.set(spec.name, row)
        const was = toCells(spec, c)
        if (cells.on) {
          if (!spec.setOn) errors.push({ row, column: 'Switch', message: 'This setting has no On/Off switch. Leave it blank' })
          else {
            settings = spec.setOn(settings, cells.on === 'On')
            if (spec.safety && was.on === 'On' && cells.on === 'Off') warnings.push(`"${spec.name}" will be switched off. This removes a safety control for all permits, including those already open.`)
          }
        }
        if (cells.value) {
          if (!spec.setValue) errors.push({ row, column: 'Value', message: 'This setting takes no value. Leave it blank' })
          else {
            const next = spec.setValue(settings, cells.value, c.masters)
            if (typeof next === 'string') errors.push({ row, column: 'Value', message: next })
            else settings = next
          }
        }
        const details = differences(columns, was, toCells(spec, { ...c, settings }))
        changes.push({ row, name: spec.name, change: details.length ? 'updated' : 'unchanged', details })
      }
      if (settings.workHours !== c.settings.workHours && !errors.length) {
        const e = validateWorkHours(settings.workHours, c.masters.employees)
        for (const [name, message] of [['Site work hours: start', e.start], ['Site work hours: end', e.end], ['Site work hours: people to alert', e.people]] as const)
          if (message) errors.push({ row: seen.get(name) ?? seen.get('Site work hours: start') ?? 0, column: 'Value', message })
      }
      return { changes, errors: errors.sort((a, b) => a.row - b.row), warnings, masters: c.masters, settings }
    },
  }
}

const timeRules = settingsSheet({
  tab: 'time-rules',
  title: 'Time Rules',
  sheet: 'Time Rules',
  noun: 'setting',
  specs: TIME_SPECS,
  examples: [
    { name: 'Site work hours: start', on: '', value: '07:00' },
    { name: 'Validation window', on: 'On', value: '60' },
  ],
  notes: ['Changes apply to all permits as soon as the upload is confirmed.'],
})

const fields = settingsSheet({
  tab: 'fields',
  title: 'Field Configuration',
  sheet: 'Field Configuration',
  noun: 'setting',
  specs: FIELD_SPECS,
  examples: [{ name: 'PO Reference field', on: 'Off' }],
  notes: ['Changes apply to all permits as soon as the upload is confirmed.'],
})

// ---------------------------------------------------------------------------
// Choosing the sheet of an uploaded file
// ---------------------------------------------------------------------------

export const SETUP_SHEETS: Record<SetupTab, SheetDef> = {
  employees,
  mapping,
  'permit-type': natureOfWork,
  checklist: checklists,
  'type-of-work': typeOfWork,
  locations,
  equipment,
  vendors,
  'time-rules': timeRules,
  fields,
}

/** A worksheet as read from a file: header texts by column number, and the filled rows below. */
export interface ReadSheet {
  name: string
  headers: Record<number, string>
  rows: { row: number; values: Record<number, string> }[]
}

export const MAX_ROWS = 2000
const header = (s: string) => norm(s.replace(/\*/g, ''))
const missingHeaders = (def: SheetDef, s: ReadSheet) => def.columns.filter((c) => c.required && !Object.values(s.headers).some((h) => header(h) === norm(c.header)))

/** Find this section's sheet and turn it into rows keyed by column, or say what is wrong with the file. */
export function pickRows(def: SheetDef, sheets: ReadSheet[]): { rows: RawRow[]; ignored: string[] } | { error: string } {
  const data = sheets.filter((s) => Object.keys(s.headers).length)
  const named = data.find((s) => same(s.name, def.sheet))
  const other = data.map((s) => Object.values(SETUP_SHEETS).find((d) => d.tab !== def.tab && same(d.sheet, s.name))).find(Boolean)
  // A renamed sheet still works if its headings match, unless it is clearly another section's file
  const sheet = named ?? (other ? undefined : data.find((s) => !missingHeaders(def, s).length))
  if (!sheet) {
    if (other) return { error: `This file is for "${other.title}". Open that Setup tab to upload it, or choose the ${def.title} file.` }
    return { error: `No "${def.sheet}" sheet was found in this file. Use Download Template on this screen and fill that in.` }
  }
  const missing = missingHeaders(def, sheet)
  if (missing.length) return { error: `The ${plural(missing.length, 'column')} ${missing.map((c) => `"${c.header}"`).join(', ')} ${missing.length === 1 ? 'is' : 'are'} missing. Keep the heading row of the template as it is (row 1).` }

  const at = new Map<number, string>()
  const ignored: string[] = []
  for (const [n, h] of Object.entries(sheet.headers)) {
    const col = def.columns.find((c) => norm(c.header) === header(h))
    if (col && ![...at.values()].includes(col.key)) at.set(Number(n), col.key)
    else ignored.push(h)
  }
  const info = new Set(def.columns.filter((c) => c.info).map((c) => c.key))
  const rows = sheet.rows
    .map((r) => ({ row: r.row, cells: Object.fromEntries([...at].map(([n, key]) => [key, r.values[n] ?? ''])) }))
    .filter((r) => Object.entries(r.cells).some(([k, v]) => v.trim() && !info.has(k)))
  if (!rows.length) return { error: `The "${sheet.name}" sheet has no filled rows below the headings.` }
  if (rows.length > MAX_ROWS) return { error: `The file has ${rows.length} rows. Upload at most ${MAX_ROWS} at a time.` }
  return { rows, ignored }
}
