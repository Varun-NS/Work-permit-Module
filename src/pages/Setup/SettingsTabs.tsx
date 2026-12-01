import { useState } from 'react'
import { Clock } from 'lucide-react'
import type { Employee, FeatureKey, Settings } from '../../types'
import { Modal } from '../../components/ui/Modal'
import { Button } from '../../components/ui/Button'
import { ConfirmModal } from '../../components/ui/ConfirmModal'
import { Field, Input, RadioGroup } from '../../components/ui/Field'
import { Toggle } from '../../components/ui/misc'
import { toast } from '../../components/ui/Toast'
import { useStore } from '../../store/useStore'
import { TIME_LIMITS, validateTimeSetting, type TimeKey } from '../../store/setupRules'
import { workHoursLabel } from '../../store/workHours'
import { WorkHoursModal } from './WorkHoursModal'
import { DetailModal, EditLink, HelpNote, SetupBar, SourceTag, SummaryCard, ViewDetailLink, sNoColumn, useScoped, type SiteScope } from './common'

interface SettingRow {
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

const TIME_ROWS: SettingRow[] = [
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

const FIELD_ROWS: SettingRow[] = [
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
    details: () => 'A "No" on a facility checklist item (cleaning, safety precaution) raises a Helpdesk ticket and shows a pop-up',
    info: 'Which items count as facility issues is set per item in Setup › Checklists (Helpdesk column). The vendor\'s own items (tools, PPE, competence) do not raise tickets. One open ticket per item; answering No again shows the existing ticket. Tickets are listed on the permit overview, the checklist tabs, the status log and the print-out. In this demo the Helpdesk module is simulated.',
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

function EditTimeModal({ k, onClose }: { k: TimeKey; onClose: () => void }) {
  const settings = useStore((s) => s.settings)
  const updateSettings = useStore((s) => s.updateSettings)
  const [v, setV] = useState(String(settings[k]))
  const [tried, setTried] = useState(false)
  const error = validateTimeSetting(k, Number(v))
  const save = () => {
    setTried(true)
    if (error || v === '') return
    updateSettings({ [k]: Number(v) } as Partial<Settings>)
    toast.success(`${TIME_LIMITS[k].label}: ${v}. Applies immediately.`)
    onClose()
  }
  return (
    <Modal
      open
      onClose={onClose}
      title="Edit Time Rule"
      icon={<Clock size={20} />}
      size="sm"
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" onClick={save}>
            Update
          </Button>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <Field label={TIME_LIMITS[k].label} required error={tried ? error ?? undefined : undefined}>
          <Input autoFocus inputMode="numeric" maxLength={3} value={v} onChange={(e) => setV(e.target.value.replace(/\D/g, ''))} invalid={tried && !!error} />
        </Field>
      </form>
    </Modal>
  )
}

function ExtensionApproverModal({ onClose }: { onClose: () => void }) {
  const settings = useStore((s) => s.settings)
  const updateSettings = useStore((s) => s.updateSettings)
  const [v, setV] = useState<Settings['extensionApprover']>(settings.extensionApprover ?? 'issuer')
  const save = () => {
    updateSettings({ extensionApprover: v })
    toast.success(`Extension requests now go to the ${v === 'approver' ? 'approver' : 'issuer'}. Requests already waiting keep their decider.`)
    onClose()
  }
  return (
    <Modal
      open
      onClose={onClose}
      title="Extension Approval"
      icon={<Clock size={20} />}
      size="sm"
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" onClick={save}>
            Update
          </Button>
        </>
      }
    >
      <Field label="Who approves extension requests?" required group>
        <RadioGroup
          name="extApprover"
          value={v}
          onChange={setV}
          options={[
            { value: 'issuer', label: 'Issuer' },
            { value: 'approver', label: 'Approver' },
          ]}
        />
      </Field>
      <p className="mt-3 text-[0.8125rem] text-muted">
        The issuer controls work on site (default). The person is taken from each permit's Approval Mapping.
      </p>
    </Modal>
  )
}

function SettingsTable({ rows, scope, onScope, note, help }: { rows: SettingRow[]; scope: SiteScope; onScope: (s: SiteScope) => void; note: string; help: React.ReactNode }) {
  const settings = useStore((s) => s.settings)
  const updateSettings = useStore((s) => s.updateSettings)
  const employees = useStore((s) => s.masters.employees)
  const [edit, setEdit] = useState<TimeKey | null>(null)
  const [custom, setCustom] = useState<SettingRow['custom'] | null>(null)
  const [view, setView] = useState<SettingRow | null>(null)
  const [confirmOff, setConfirmOff] = useState<SettingRow | null>(null)
  const scoped = useScoped(rows, scope)

  const isOn = (r: SettingRow) => (r.feature ? settings.features[r.feature] : r.setting ? settings[r.setting] : true)
  const apply = (r: SettingRow, v: boolean) => {
    if (r.feature) updateSettings({ features: { ...settings.features, [r.feature]: v } })
    else if (r.setting) updateSettings({ [r.setting]: v } as Partial<Settings>)
    toast[v ? 'success' : 'warning'](`${r.name} switched ${v ? 'on' : 'off'}. Applies immediately.`)
  }

  return (
    <>
      <HelpNote>{help}</HelpNote>
      <SetupBar applied={scope} onApply={onScope} />
      <SummaryCard
        rows={scoped}
        rowKey={(r) => r.key}
        note={note}
        columns={[
          sNoColumn(),
          { key: 'view', header: 'View Detail', render: (r) => <ViewDetailLink onClick={() => setView(r)} /> },
          { key: 'name', header: 'Name', minWidth: 190, render: (r) => r.name },
          { key: 'details', header: 'Details', minWidth: 320, render: (r) => r.details(settings, employees) },
          { key: 'src', header: 'Source', render: (r) => <SourceTag source={r.source} /> },
          {
            key: 'status',
            header: 'Status',
            render: (r) =>
              r.feature || r.setting ? (
                <Toggle checked={isOn(r)} label={`${r.name} on`} onChange={(v) => (!v && r.safety ? setConfirmOff(r) : apply(r, v))} />
              ) : (
                <span className="text-[0.8125rem] text-muted">Always on</span>
              ),
          },
          {
            key: 'act',
            header: 'Action',
            render: (r) =>
              r.custom ? <EditLink onClick={() => setCustom(r.custom!)} /> : r.edit ? <EditLink onClick={() => setEdit(r.edit!)} /> : <span className="text-muted">-</span>,
          },
        ]}
      />
      {edit && <EditTimeModal k={edit} onClose={() => setEdit(null)} />}
      {custom === 'workHours' && <WorkHoursModal onClose={() => setCustom(null)} />}
      {custom === 'extensionApprover' && <ExtensionApproverModal onClose={() => setCustom(null)} />}
      {view && (
        <DetailModal
          title={view.name}
          onClose={() => setView(null)}
          rows={[
            ['Current setting', view.details(settings, employees)],
            ['Status', view.feature || view.setting ? (isOn(view) ? 'On' : 'Off') : 'Always on'],
            ['Source', view.source === 'documented' ? 'Documented in the Helix Sense guide' : 'Proposed addition (not in the Helix Sense guide)'],
            ['Safety control', view.safety ? 'Yes' : 'No'],
          ]}
        >
          <p className="mt-4 text-[0.875rem] text-ink">{view.info}</p>
        </DetailModal>
      )}
      <ConfirmModal
        open={!!confirmOff}
        title={`Switch off ${confirmOff?.name ?? ''}?`}
        message={
          <>
            This removes a safety control from the workflow for <strong>all permits</strong>, including those already open.
            <span className="mt-2 block text-muted">{confirmOff?.info}</span>
          </>
        }
        confirmLabel="Switch off"
        danger
        onClose={() => setConfirmOff(null)}
        onConfirm={() => {
          if (confirmOff) apply(confirmOff, false)
          setConfirmOff(null)
        }}
      />
    </>
  )
}

export function TimeRulesTab(props: { scope: SiteScope; onScope: (s: SiteScope) => void }) {
  return (
    <SettingsTable
      rows={TIME_ROWS}
      {...props}
      note="Time rules apply to all permits immediately."
      help={
        <>
          Timing rules for every permit. Click <strong>Edit</strong> to change a number, or use the switch to turn a rule off. Rules marked as safety controls ask for
          confirmation before they are switched off.
        </>
      }
    />
  )
}

export function FieldConfigTab(props: { scope: SiteScope; onScope: (s: SiteScope) => void }) {
  return (
    <SettingsTable
      rows={FIELD_ROWS}
      {...props}
      note="Switches apply to all permits immediately."
      help={
        <>
          Turn optional form fields and extra actions on or off for the whole site. Items tagged <em>Proposed</em> are additions beyond the Helix Sense guide.
        </>
      }
    />
  )
}
