import { useState } from 'react'
import { Clock } from 'lucide-react'
import type { Settings } from '../../types'
import { Modal } from '../../components/ui/Modal'
import { Button } from '../../components/ui/Button'
import { ConfirmModal } from '../../components/ui/ConfirmModal'
import { Field, Input, RadioGroup } from '../../components/ui/Field'
import { Toggle } from '../../components/ui/misc'
import { toast } from '../../components/ui/Toast'
import { useStore } from '../../store/useStore'
import { TIME_LIMITS, validateTimeSetting, type TimeKey } from '../../store/setupRules'
import { FIELD_ROWS, TIME_ROWS, type SettingRow } from '../../store/settingRows'
import { WorkHoursModal } from './WorkHoursModal'
import { DetailModal, EditLink, HelpNote, SetupBar, SourceTag, SummaryCard, ViewDetailLink, sNoColumn, useScoped, type SiteScope } from './common'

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

function SettingsTable({ tab, rows, scope, onScope, note, help }: { tab: 'time-rules' | 'fields'; rows: SettingRow[]; scope: SiteScope; onScope: (s: SiteScope) => void; note: string; help: React.ReactNode }) {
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
        excel={tab}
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
      tab="time-rules"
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
      tab="fields"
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
