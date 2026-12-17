import { useState } from 'react'
import { Wrench } from 'lucide-react'
import type { TypeOfWork } from '../../types'
import { Modal } from '../../components/ui/Modal'
import { Button } from '../../components/ui/Button'
import { Field, Input } from '../../components/ui/Field'
import { Toggle } from '../../components/ui/misc'
import { toast } from '../../components/ui/Toast'
import { showSuccess } from '../../components/ui/SuccessDialog'
import { useStore } from '../../store/useStore'
import { validateTypeOfWork } from '../../store/setupRules'
import { uid } from '../../lib/ids'
import { AddButton, DetailModal, EditLink, HelpNote, SetupBar, SummaryCard, ViewDetailLink, sNoColumn, useScoped, type SiteScope } from './common'

function TypeOfWorkModal({ editing, onClose }: { editing?: TypeOfWork; onClose: () => void }) {
  const masters = useStore((s) => s.masters)
  const updateMasters = useStore((s) => s.updateMasters)
  const [name, setName] = useState(editing?.name ?? '')
  const [tried, setTried] = useState(false)
  const error = validateTypeOfWork(name, masters, editing?.id)

  const save = () => {
    setTried(true)
    if (error) return
    const n = name.trim()
    if (editing) updateMasters((m) => ({ ...m, typesOfWork: m.typesOfWork.map((t) => (t.id === editing.id ? { ...t, name: n } : t)) }))
    else updateMasters((m) => ({ ...m, typesOfWork: [...m.typesOfWork, { id: uid('tow_'), name: n, active: true }] }))
    onClose()
    showSuccess({
      title: 'Type of Work',
      message: editing ? 'Type of work updated successfully' : 'Type of work created successfully',
      detail: (
        <>
          <strong className="text-ink">{n}</strong> is available on Create Work Permit.
        </>
      ),
    })
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={editing ? 'Edit Type of Work' : 'Add Type of Work'}
      icon={<Wrench size={20} />}
      size="sm"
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
      <form
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <Field label="Type of Work" required error={tried ? error ?? undefined : undefined}>
          <Input autoFocus value={name} maxLength={40} onChange={(e) => setName(e.target.value)} invalid={tried && !!error} placeholder="e.g. Fire Fighting" />
        </Field>
      </form>
    </Modal>
  )
}

export function TypeOfWorkTab({ scope, onScope }: { scope: SiteScope; onScope: (s: SiteScope) => void }) {
  const masters = useStore((s) => s.masters)
  const permits = useStore((s) => s.permits)
  const updateMasters = useStore((s) => s.updateMasters)
  const [modal, setModal] = useState<{ edit?: TypeOfWork } | null>(null)
  const [view, setView] = useState<TypeOfWork | null>(null)
  const rows = useScoped(masters.typesOfWork, scope)
  const count = (id: string) => permits.filter((p) => p.typeOfWorkId === id).length

  return (
    <>
      <HelpNote examples={['Mechanical', 'Electrical', 'Fire Fighting', 'Housekeeping']}>
        The trade doing the job, shown in the <strong>Type of Work</strong> dropdown on Create Work Permit and used in filters and reports.
      </HelpNote>
      <SetupBar applied={scope} onApply={onScope} add={<AddButton label="Add Type of Work" onClick={() => setModal({})} />} />
      <SummaryCard
        excel="type-of-work"
        rows={rows}
        rowKey={(t) => t.id}
        columns={[
          sNoColumn(),
          { key: 'view', header: 'View Detail', render: (t) => <ViewDetailLink onClick={() => setView(t)} /> },
          { key: 'name', header: 'Type of Work', minWidth: 200, render: (t) => t.name },
          { key: 'used', header: 'Permits', render: (t) => count(t.id) },
          {
            key: 'status',
            header: 'Status',
            render: (t) => (
              <Toggle
                checked={t.active}
                label={`${t.name} active`}
                onChange={(v) => {
                  updateMasters((m) => ({ ...m, typesOfWork: m.typesOfWork.map((x) => (x.id === t.id ? { ...x, active: v } : x)) }))
                  toast.success(`${t.name} ${v ? 'activated' : 'deactivated'}.`)
                }}
              />
            ),
          },
          { key: 'act', header: 'Action', render: (t) => <EditLink onClick={() => setModal({ edit: t })} /> },
        ]}
      />
      {modal && <TypeOfWorkModal editing={modal.edit} onClose={() => setModal(null)} />}
      {view && (
        <DetailModal
          title={`Type of Work: ${view.name}`}
          onClose={() => setView(null)}
          rows={[
            ['Type of Work', view.name],
            ['Status', view.active ? 'Active' : 'Inactive'],
            ['Permits raised', String(count(view.id))],
          ]}
        />
      )}
    </>
  )
}
