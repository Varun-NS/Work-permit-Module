import { useState } from 'react'
import { TriangleAlert, Users } from 'lucide-react'
import type { ApprovalMapping, ProfileId } from '../../types'
import { Modal } from '../../components/ui/Modal'
import { Button } from '../../components/ui/Button'
import { Field, Select } from '../../components/ui/Field'
import { Toggle } from '../../components/ui/misc'
import { toast } from '../../components/ui/Toast'
import { showSuccess } from '../../components/ui/SuccessDialog'
import { useStore } from '../../store/useStore'
import { mappingWarnings } from '../../store/setupRules'
import { PROFILES, PROFILE_BY_ID } from '../../data/profiles'
import { AddButton, DetailModal, EditLink, HelpNote, SetupBar, SummaryCard, ViewDetailLink, sNoColumn, useScoped, type SiteScope } from './common'

const SLOTS = ['approver', 'issuer', 'validator', 'reviewer'] as const
const label = (s: string) => s[0].toUpperCase() + s.slice(1)
const who = (id: ProfileId) => `${PROFILE_BY_ID[id].name} (${PROFILE_BY_ID[id].shortRole})`

function MappingModal({ editing, onClose }: { editing?: ApprovalMapping; onClose: () => void }) {
  const masters = useStore((s) => s.masters)
  const updateMasters = useStore((s) => s.updateMasters)
  const unmapped = masters.permitTypes.filter((t) => !masters.mappings.some((m) => m.permitTypeId === t.id))
  const [d, setD] = useState<ApprovalMapping>(editing ?? { permitTypeId: '', approver: 'priya', issuer: 'arjun', validator: 'meena', reviewer: 'priya', active: true })
  const [tried, setTried] = useState(false)
  const warnings = mappingWarnings(d)
  const typeName = masters.permitTypes.find((t) => t.id === d.permitTypeId)?.name ?? ''

  const save = () => {
    setTried(true)
    if (!d.permitTypeId) return
    if (editing) updateMasters((m) => ({ ...m, mappings: m.mappings.map((x) => (x.permitTypeId === d.permitTypeId ? d : x)) }))
    else updateMasters((m) => ({ ...m, mappings: [...m.mappings, d] }))
    onClose()
    showSuccess({
      title: 'Approval Mapping',
      message: editing ? 'Approval mapping updated successfully' : 'Approval mapping created successfully',
      detail: (
        <>
          <strong className="text-ink">{typeName}</strong>: approver {PROFILE_BY_ID[d.approver].name}, issuer {PROFILE_BY_ID[d.issuer].name}, validator{' '}
          {PROFILE_BY_ID[d.validator].name}, reviewer {PROFILE_BY_ID[d.reviewer].name}.
          <br />
          Applies to permits created from now on.
        </>
      ),
    })
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={editing ? `Edit Approval Mapping: ${typeName}` : 'Add Approval Mapping'}
      icon={<Users size={22} />}
      size="lg"
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" onClick={save}>
            {editing ? 'Update' : 'Save'}
          </Button>
        </>
      }
    >
      <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
        {!editing && (
          <Field label="Nature of Work" required error={tried && !d.permitTypeId ? 'This field is required' : undefined} className="sm:col-span-2">
            <Select value={d.permitTypeId} onChange={(e) => setD({ ...d, permitTypeId: e.target.value })} options={unmapped.map((t) => ({ value: t.id, label: t.name }))} invalid={tried && !d.permitTypeId} />
          </Field>
        )}
        {SLOTS.map((slot) => (
          <Field key={slot} label={label(slot)} required>
            <Select value={d[slot]} placeholder={false} onChange={(e) => setD({ ...d, [slot]: e.target.value as ProfileId })} options={PROFILES.map((p) => ({ value: p.id, label: `${p.name} (${p.shortRole})` }))} />
          </Field>
        ))}
      </div>
      {warnings.length > 0 && (
        <div className="mt-5 space-y-1 rounded-lg border border-[#f3d18a] bg-[#FFF8E6] px-4 py-3 text-[0.875rem] text-[#6b4d00]">
          {warnings.map((w) => (
            <div key={w} className="flex gap-2">
              <TriangleAlert size={16} className="mt-0.5 shrink-0" /> {w}
            </div>
          ))}
        </div>
      )}
      <p className="mt-4 text-[0.8125rem] text-muted">
        The mapping decides who may act on a permit. It is copied onto each permit when it is created, so existing permits keep their current people.
      </p>
    </Modal>
  )
}

export function ApprovalMappingTab({ scope, onScope }: { scope: SiteScope; onScope: (s: SiteScope) => void }) {
  const masters = useStore((s) => s.masters)
  const updateMasters = useStore((s) => s.updateMasters)
  const [modal, setModal] = useState<{ edit?: ApprovalMapping } | null>(null)
  const [view, setView] = useState<ApprovalMapping | null>(null)
  const rows = useScoped(masters.mappings, scope)
  const typeName = (id: string) => masters.permitTypes.find((t) => t.id === id)?.name ?? '-'
  const unmapped = masters.permitTypes.filter((t) => !masters.mappings.some((m) => m.permitTypeId === t.id))

  return (
    <>
      <HelpNote>
        For each Nature of Work, choose <strong>who approves</strong> the request, <strong>who issues</strong> the permit (usually HSE), <strong>who validates</strong> the site
        before work starts and <strong>who reviews and closes</strong> it. In this demo only the four demo profiles can be chosen, so that every step can be played.
      </HelpNote>
      <SetupBar
        applied={scope}
        onApply={onScope}
        add={<AddButton label="Add Approval Mapping" onClick={() => setModal({})} disabledReason={unmapped.length ? undefined : 'Every permit type already has a mapping. Use Edit to change it.'} />}
      />
      <SummaryCard
        excel="mapping"
        rows={rows}
        rowKey={(m) => m.permitTypeId}
        columns={[
          sNoColumn(),
          { key: 'view', header: 'View Detail', render: (m) => <ViewDetailLink onClick={() => setView(m)} /> },
          { key: 'type', header: 'Nature of Work', minWidth: 150, render: (m) => typeName(m.permitTypeId) },
          ...SLOTS.map((slot) => ({ key: slot, header: label(slot), minWidth: 140, render: (m: ApprovalMapping) => PROFILE_BY_ID[m[slot]].name })),
          {
            key: 'status',
            header: 'Status',
            render: (m: ApprovalMapping) => (
              <Toggle
                checked={m.active}
                label={`${typeName(m.permitTypeId)} mapping active`}
                onChange={(v) => {
                  updateMasters((x) => ({ ...x, mappings: x.mappings.map((y) => (y.permitTypeId === m.permitTypeId ? { ...y, active: v } : y)) }))
                  toast[v ? 'success' : 'warning'](v ? `Mapping for ${typeName(m.permitTypeId)} activated.` : `Mapping for ${typeName(m.permitTypeId)} deactivated: new ${typeName(m.permitTypeId)} permits cannot be created until it is active.`)
                }}
              />
            ),
          },
          { key: 'act', header: 'Action', render: (m: ApprovalMapping) => <EditLink onClick={() => setModal({ edit: m })} /> },
        ]}
      />
      {modal && <MappingModal editing={modal.edit} onClose={() => setModal(null)} />}
      {view && (
        <DetailModal
          title={`Approval Mapping: ${typeName(view.permitTypeId)}`}
          onClose={() => setView(null)}
          rows={[...SLOTS.map((s) => [label(s), who(view[s])] as [string, string]), ['Status', view.active ? 'Active' : 'Inactive']]}
        >
          {mappingWarnings(view).map((w) => (
            <p key={w} className="mt-4 text-[0.8125rem] text-[#B45309]">
              {w}
            </p>
          ))}
        </DetailModal>
      )}
    </>
  )
}
