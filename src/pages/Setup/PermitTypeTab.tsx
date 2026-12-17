import { useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import type { PermitType } from '../../types'
import { Modal } from '../../components/ui/Modal'
import { Button } from '../../components/ui/Button'
import { Field, Input, Select } from '../../components/ui/Field'
import { Toggle } from '../../components/ui/misc'
import { toast } from '../../components/ui/Toast'
import { showSuccess } from '../../components/ui/SuccessDialog'
import { ErrorBox } from '../PermitDetail/modals/shared'
import { useStore } from '../../store/useStore'
import { validatePermitType, type PermitTypeDraft } from '../../store/setupRules'
import { uid } from '../../lib/ids'
import { PROFILE_BY_ID } from '../../data/profiles'
import { AddButton, DetailModal, EditLink, HelpNote, SetupBar, SummaryCard, ViewDetailLink, sNoColumn, useScoped, type SiteScope } from './common'

function PermitTypeModal({ editing, onClose }: { editing?: PermitType; onClose: () => void }) {
  const masters = useStore((s) => s.masters)
  const updateMasters = useStore((s) => s.updateMasters)
  const [d, setD] = useState<PermitTypeDraft>(
    editing ?? { name: '', maxDurationHours: 8, fireWatchRequired: false, readinessChecklistId: '', workChecklistId: '', active: true },
  )
  const [hours, setHours] = useState(String(d.maxDurationHours))
  const [tried, setTried] = useState(false)
  const draft = { ...d, maxDurationHours: Number(hours) }
  const errors = validatePermitType(draft, masters, editing?.id)
  const err = (k: keyof PermitTypeDraft) => (tried ? errors[k] : undefined)
  const lists = (kind: 'readiness' | 'work') =>
    masters.checklists.filter((c) => c.kind === kind && (c.active || c.id === (kind === 'readiness' ? d.readinessChecklistId : d.workChecklistId))).map((c) => ({ value: c.id, label: c.name }))

  const save = () => {
    setTried(true)
    if (Object.keys(errors).length) return
    const clean = { ...draft, name: draft.name.trim() }
    if (editing) {
      updateMasters((m) => ({ ...m, permitTypes: m.permitTypes.map((t) => (t.id === editing.id ? { ...editing, ...clean } : t)) }))
      onClose()
      showSuccess({
        title: 'Nature of Work',
        message: 'Nature of work updated successfully',
        detail: (
          <>
            <strong className="text-ink">{clean.name}</strong> · max {clean.maxDurationHours} h{clean.fireWatchRequired ? ' · fire watch required' : ''}
            <br />
            Changes apply to permits created from now on.
          </>
        ),
      })
      return
    } else {
      const id = uid('pt_')
      updateMasters((m) => ({
        ...m,
        permitTypes: [...m.permitTypes, { id, ...clean }],
        mappings: [...m.mappings, { permitTypeId: id, approver: 'priya', issuer: 'arjun', validator: 'meena', reviewer: 'priya', active: true }],
      }))
      onClose()
      showSuccess({
        title: 'Nature of Work',
        message: 'Nature of work created successfully',
        detail: (
          <>
            <strong className="text-ink">{clean.name}</strong> · max {clean.maxDurationHours} h{clean.fireWatchRequired ? ' · fire watch required' : ''}
            <br />
            A default approval mapping was added (Priya approves and reviews, Arjun issues, Meena validates). It is now available on Create Work Permit.
          </>
        ),
      })
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={editing ? 'Edit Nature of Work' : 'Add Nature of Work'}
      icon={<ShieldCheck size={22} />}
      size="lg"
      footer={
        <>
          {tried && Object.keys(errors).length > 0 && (
            <div className="w-full sm:mr-auto sm:w-auto sm:flex-1">
              <ErrorBox>
                {Object.keys(errors).length} field{Object.keys(errors).length === 1 ? ' needs' : 's need'} attention.
              </ErrorBox>
            </div>
          )}
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" onClick={save}>
            {editing ? 'Update' : 'Save'}
          </Button>
        </>
      }
    >
      <form
        className="grid gap-x-8 gap-y-5 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <Field label="Nature of Work (Permit Type)" required error={err('name')}>
          <Input autoFocus value={d.name} maxLength={50} onChange={(e) => setD({ ...d, name: e.target.value })} invalid={!!err('name')} placeholder="e.g. Excavation" />
        </Field>
        <Field label="Max Duration (hours)" required error={err('maxDurationHours')}>
          <Input inputMode="numeric" value={hours} maxLength={2} onChange={(e) => setHours(e.target.value.replace(/\D/g, ''))} invalid={!!err('maxDurationHours')} />
        </Field>
        <Field label="Readiness Checklist" required error={err('readinessChecklistId')}>
          <Select value={d.readinessChecklistId} onChange={(e) => setD({ ...d, readinessChecklistId: e.target.value })} options={lists('readiness')} invalid={!!err('readinessChecklistId')} />
        </Field>
        <Field label="Work Checklist" required error={err('workChecklistId')}>
          <Select value={d.workChecklistId} onChange={(e) => setD({ ...d, workChecklistId: e.target.value })} options={lists('work')} invalid={!!err('workChecklistId')} />
        </Field>
        <Field label="Fire watch required at closure" group>
          <div className="flex h-[2.875rem] items-center gap-3">
            <Toggle checked={d.fireWatchRequired} onChange={(v) => setD({ ...d, fireWatchRequired: v })} label="Fire watch required" />
            <span className="text-[0.875rem] text-muted">{d.fireWatchRequired ? 'Yes, "done by" and "completed at" are mandatory on close' : 'No'}</span>
          </div>
        </Field>
        <Field label="Status" group>
          <div className="flex h-[2.875rem] items-center gap-3">
            <Toggle checked={d.active} onChange={(v) => setD({ ...d, active: v })} label="Active" />
            <span className="text-[0.875rem] text-muted">{d.active ? 'Active: available when creating permits' : 'Inactive'}</span>
          </div>
        </Field>
        <button type="submit" className="hidden" />
      </form>
      <p className="mt-5 text-[0.8125rem] text-muted">Existing permits keep the checklists and limits they were created with.</p>
    </Modal>
  )
}

export function PermitTypeTab({ scope, onScope }: { scope: SiteScope; onScope: (s: SiteScope) => void }) {
  const masters = useStore((s) => s.masters)
  const permits = useStore((s) => s.permits)
  const updateMasters = useStore((s) => s.updateMasters)
  const [modal, setModal] = useState<{ edit?: PermitType } | null>(null)
  const [view, setView] = useState<PermitType | null>(null)
  const rows = useScoped(masters.permitTypes, scope)
  const cl = (id: string) => masters.checklists.find((c) => c.id === id)?.name ?? '-'

  return (
    <>
      <HelpNote examples={['Hot Work (8 h, fire watch)', 'Electrical (10 h)', 'Excavation']}>
        The <strong>Nature of Work</strong> list on Create Work Permit (also called permit type). Each one sets the <strong>maximum permit length</strong>, whether a{' '}
        <strong>fire watch</strong> is needed at closure, and which <strong>readiness</strong> and <strong>work checklists</strong> are used. Write the checklists first in the
        Checklists tab.
      </HelpNote>
      <SetupBar applied={scope} onApply={onScope} add={<AddButton label="Add Nature of Work" onClick={() => setModal({})} />} />
      <SummaryCard
        excel="permit-type"
        rows={rows}
        rowKey={(t) => t.id}
        columns={[
          sNoColumn(),
          { key: 'view', header: 'View Detail', render: (t) => <ViewDetailLink onClick={() => setView(t)} /> },
          { key: 'name', header: 'Nature of Work', minWidth: 160, render: (t) => t.name },
          { key: 'dur', header: 'Max Duration', render: (t) => `${t.maxDurationHours} h` },
          { key: 'fw', header: 'Fire Watch', render: (t) => (t.fireWatchRequired ? 'Required' : '-') },
          { key: 'rc', header: 'Readiness Checklist', minWidth: 220, render: (t) => cl(t.readinessChecklistId) },
          { key: 'wc', header: 'Work Checklist', minWidth: 180, render: (t) => cl(t.workChecklistId) },
          {
            key: 'status',
            header: 'Status',
            render: (t) => (
              <Toggle
                checked={t.active}
                label={`${t.name} active`}
                onChange={(v) => {
                  updateMasters((m) => ({ ...m, permitTypes: m.permitTypes.map((x) => (x.id === t.id ? { ...x, active: v } : x)) }))
                  toast.success(`${t.name} ${v ? 'activated' : 'deactivated'}. ${v ? 'Available' : 'No longer offered'} when creating permits.`)
                }}
              />
            ),
          },
          { key: 'act', header: 'Action', render: (t) => <EditLink onClick={() => setModal({ edit: t })} /> },
        ]}
      />
      {modal && <PermitTypeModal editing={modal.edit} onClose={() => setModal(null)} />}
      {view && (
        <DetailModal
          title={`Nature of Work: ${view.name}`}
          onClose={() => setView(null)}
          rows={(() => {
            const map = masters.mappings.find((x) => x.permitTypeId === view.id)
            return [
              ['Nature of Work', view.name],
              ['Status', view.active ? 'Active' : 'Inactive'],
              ['Max Duration', `${view.maxDurationHours} hours`],
              ['Fire Watch at Closure', view.fireWatchRequired ? 'Required' : 'Not required'],
              ['Readiness Checklist', cl(view.readinessChecklistId)],
              ['Work Checklist', cl(view.workChecklistId)],
              ['Approver / Issuer', map ? `${PROFILE_BY_ID[map.approver].name} / ${PROFILE_BY_ID[map.issuer].name}` : 'No mapping'],
              ['Validator / Reviewer', map ? `${PROFILE_BY_ID[map.validator].name} / ${PROFILE_BY_ID[map.reviewer].name}` : 'No mapping'],
              ['Permits raised', String(permits.filter((p) => p.permitTypeId === view.id).length)],
            ]
          })()}
        />
      )}
    </>
  )
}
