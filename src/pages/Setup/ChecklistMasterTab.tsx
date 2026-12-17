import { useState } from 'react'
import { ArrowDown, ArrowUp, ClipboardList, Plus, Trash2 } from 'lucide-react'
import type { AnswerType, ChecklistItem, ChecklistTemplate } from '../../types'
import { Modal } from '../../components/ui/Modal'
import { Button } from '../../components/ui/Button'
import { Field, Input, RadioGroup } from '../../components/ui/Field'
import { Toggle } from '../../components/ui/misc'
import { toast } from '../../components/ui/Toast'
import { showSuccess } from '../../components/ui/SuccessDialog'
import { ErrorBox } from '../PermitDetail/modals/shared'
import { useStore } from '../../store/useStore'
import { canDeactivateChecklist, checklistUsedBy, hasChecklistErrors, validateChecklist, type ChecklistDraft } from '../../store/setupRules'
import { uid } from '../../lib/ids'
import { CriticalTag } from '../PermitDetail/modals/shared'
import { HelpdeskTag } from '../../components/permit/HelpdeskTicket'
import { AddButton, DetailModal, EditLink, HelpNote, SetupBar, SummaryCard, ViewDetailLink, sNoColumn, useScoped, type SiteScope } from './common'

const ANSWER_TYPES: { value: AnswerType; label: string }[] = [
  { value: 'yesno', label: 'Yes / No' },
  { value: 'text', label: 'Text' },
  { value: 'number', label: 'Number' },
  { value: 'photo', label: 'Photo' },
]

const newItem = (order: number): ChecklistItem => ({ id: uid('ci_'), question: '', answerType: 'yesno', mandatory: true, critical: false, order })

function ChecklistEditor({ editing, onClose }: { editing?: ChecklistTemplate; onClose: () => void }) {
  const masters = useStore((s) => s.masters)
  const updateMasters = useStore((s) => s.updateMasters)
  const [d, setD] = useState<ChecklistDraft>(() =>
    editing
      ? { name: editing.name, kind: editing.kind, active: editing.active, items: [...editing.items].sort((a, b) => a.order - b.order).map((i) => ({ ...i })) }
      : { name: '', kind: 'readiness', active: true, items: [newItem(1)] },
  )
  const [tried, setTried] = useState(false)
  const errors = validateChecklist(d, masters, editing?.id)
  const usedBy = editing ? checklistUsedBy(editing.id, masters) : []

  const setItems = (items: ChecklistItem[]) => setD({ ...d, items: items.map((it, i) => ({ ...it, order: i + 1 })) })
  const patch = (id: string, p: Partial<ChecklistItem>) =>
    setItems(d.items.map((it) => (it.id === id ? { ...it, ...p, ...(p.answerType && p.answerType !== 'yesno' ? { critical: false, helpdesk: false } : {}) } : it)))
  const move = (idx: number, dir: -1 | 1) => {
    const items = [...d.items]
    const [x] = items.splice(idx, 1)
    items.splice(idx + dir, 0, x)
    setItems(items)
  }

  const [blockMsg, setBlockMsg] = useState('')
  const itemErrorCount = Object.keys(errors.items).length

  const save = () => {
    setTried(true)
    setBlockMsg('')
    if (hasChecklistErrors(errors)) {
      // Bring the first problem into view: the editor body scrolls independently
      requestAnimationFrame(() => document.querySelector('[role=dialog] .wp-invalid')?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
      return
    }
    if (editing && !d.active) {
      const block = canDeactivateChecklist(editing.id, masters)
      if (block) return setBlockMsg(block)
    }
    const clean: ChecklistDraft = { ...d, name: d.name.trim(), items: d.items.map((i) => ({ ...i, question: i.question.trim() })) }
    const critical = clean.items.filter((i) => i.critical).length
    const summary = `${clean.items.length} item${clean.items.length === 1 ? '' : 's'}, ${critical} critical · ${clean.kind === 'readiness' ? 'Readiness' : 'Work'} checklist`
    if (editing) {
      updateMasters((m) => ({ ...m, checklists: m.checklists.map((c) => (c.id === editing.id ? { ...editing, ...clean } : c)) }))
      onClose()
      showSuccess({
        title: 'Checklists',
        message: 'Checklist updated successfully',
        detail: (
          <>
            <strong className="text-ink">{clean.name}</strong> · {summary}
            <br />
            Changes apply to permits created from now on; existing permits keep their copy.
          </>
        ),
      })
    } else {
      updateMasters((m) => ({ ...m, checklists: [...m.checklists, { id: uid('cl_'), ...clean }] }))
      onClose()
      showSuccess({
        title: 'Checklists',
        message: 'Checklist created successfully',
        detail: (
          <>
            <strong className="text-ink">{clean.name}</strong> · {summary}
            <br />
            To use it, select it on a permit type in the Permit Type tab.
          </>
        ),
      })
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={editing ? 'Edit Checklist' : 'Add Checklist'}
      icon={<ClipboardList size={22} />}
      size="xl"
      mobileFull
      footer={
        <>
          {tried && (hasChecklistErrors(errors) || blockMsg) && (
            <div className="w-full sm:mr-auto sm:w-auto sm:flex-1">
              <ErrorBox>
                {blockMsg ||
                  [
                    errors.name ? 'Enter a checklist name.' : '',
                    errors.general ?? '',
                    itemErrorCount ? `${itemErrorCount} item${itemErrorCount === 1 ? ' has' : 's have'} an empty or duplicate question: fill it in or delete the row.` : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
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
      <div className="grid gap-x-8 gap-y-5 sm:grid-cols-3">
        <Field label="Checklist Name" required error={tried ? errors.name : undefined} className="sm:col-span-1">
          <Input autoFocus value={d.name} maxLength={60} onChange={(e) => setD({ ...d, name: e.target.value })} invalid={tried && !!errors.name} />
        </Field>
        <Field label="Type" group>
          <RadioGroup
            name="kind"
            value={d.kind}
            disabled={usedBy.length > 0}
            onChange={(k) => setD({ ...d, kind: k })}
            options={[
              { value: 'readiness', label: 'Readiness' },
              { value: 'work', label: 'Work' },
            ]}
          />
        </Field>
        <Field label="Status" group>
          <div className="flex h-[2.875rem] items-center gap-3">
            <Toggle checked={d.active} onChange={(v) => setD({ ...d, active: v })} label="Active" />
            <span className="text-[0.875rem] text-muted">{d.active ? 'Active' : 'Inactive'}</span>
          </div>
        </Field>
      </div>
      {usedBy.length > 0 && <p className="mt-3 text-[0.8125rem] text-muted">Used by: {usedBy.map((t) => t.name).join(', ')}. Existing permits keep their copy of the checklist.</p>}

      <div className="mt-6">
        <div className="mb-2 hidden grid-cols-[56px_1fr_150px_100px_90px_110px_44px] gap-3 rounded-lg bg-lavender px-3 py-2.5 text-[0.875rem] font-bold lg:grid">
          <span>Order</span>
          <span>Question</span>
          <span>Answer Type</span>
          <span>Mandatory</span>
          <span>Critical</span>
          <span title="Facility item: a No can be reported with the Raise Helpdesk Ticket button">Helpdesk</span>
          <span />
        </div>
        <ol className="space-y-2">
          {d.items.map((it, idx) => (
            <li key={it.id} className="rounded-lg border border-line p-3">
              <div className="grid items-center gap-3 lg:grid-cols-[56px_1fr_150px_100px_90px_110px_44px]">
                <div className="flex items-center gap-1">
                  <span className="w-5 text-[0.875rem] text-muted">{idx + 1}</span>
                  <div className="flex flex-col">
                    <button type="button" aria-label="Move up" disabled={idx === 0} onClick={() => move(idx, -1)} className="text-muted hover:text-navy disabled:opacity-30">
                      <ArrowUp size={15} />
                    </button>
                    <button type="button" aria-label="Move down" disabled={idx === d.items.length - 1} onClick={() => move(idx, 1)} className="text-muted hover:text-navy disabled:opacity-30">
                      <ArrowDown size={15} />
                    </button>
                  </div>
                </div>
                <div>
                  <Input className="h-[2.5rem]" value={it.question} maxLength={160} placeholder="Checklist question" onChange={(e) => patch(it.id, { question: e.target.value })} invalid={tried && !!errors.items[it.id]} aria-label={`Question ${idx + 1}`} />
                  {tried && errors.items[it.id] && <div className="mt-1 text-[0.75rem] text-[#D32F2F]">{errors.items[it.id]}</div>}
                </div>
                <select className="wp-input h-[2.5rem]" value={it.answerType} onChange={(e) => patch(it.id, { answerType: e.target.value as AnswerType })} aria-label={`Answer type ${idx + 1}`}>
                  {ANSWER_TYPES.map((a) => (
                    <option key={a.value} value={a.value}>
                      {a.label}
                    </option>
                  ))}
                </select>
                <label className="inline-flex items-center gap-2 text-[0.875rem]">
                  <input type="checkbox" className="h-4 w-4 accent-navy" checked={it.mandatory} onChange={(e) => patch(it.id, { mandatory: e.target.checked })} />
                  <span className="lg:hidden">Mandatory</span>
                  <span className="hidden lg:inline">{it.mandatory ? 'Yes' : 'No'}</span>
                </label>
                <label className={`inline-flex items-center gap-2 text-[0.875rem] ${it.answerType !== 'yesno' ? 'opacity-40' : ''}`} title={it.answerType !== 'yesno' ? 'Only Yes/No items can be critical' : undefined}>
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-[#C62828]"
                    disabled={it.answerType !== 'yesno'}
                    checked={it.critical}
                    onChange={(e) => patch(it.id, { critical: e.target.checked, mandatory: e.target.checked ? true : it.mandatory })}
                  />
                  <span className="lg:hidden">Critical</span>
                  {it.critical && <CriticalTag />}
                </label>
                <label
                  className={`inline-flex items-center gap-2 text-[0.875rem] ${it.answerType !== 'yesno' ? 'opacity-40' : ''}`}
                  title={it.answerType !== 'yesno' ? 'Only Yes/No items can go on a Helpdesk ticket' : 'Facility item (cleaning, safety precaution): a "No" can be reported on a Helpdesk ticket. Leave off for the vendor\'s own items.'}
                >
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-[#1565C0]"
                    disabled={it.answerType !== 'yesno'}
                    checked={!!it.helpdesk}
                    onChange={(e) => patch(it.id, { helpdesk: e.target.checked })}
                    aria-label={`Can go on a Helpdesk ticket, item ${idx + 1}`}
                  />
                  <span className="lg:hidden">Helpdesk item</span>
                  <span className="hidden lg:inline">{it.helpdesk ? 'Yes' : 'No'}</span>
                </label>
                <button
                  type="button"
                  aria-label={`Delete item ${idx + 1}`}
                  onClick={() => setItems(d.items.filter((x) => x.id !== it.id))}
                  className="justify-self-start rounded-md p-2 text-muted hover:bg-[#fdecec] hover:text-[#C62828]"
                >
                  <Trash2 size={17} />
                </button>
              </div>
            </li>
          ))}
        </ol>
        <button type="button" onClick={() => setItems([...d.items, newItem(d.items.length + 1)])} className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-navy px-4 py-1.5 text-[0.875rem] text-navy hover:bg-lavender">
          <Plus size={15} /> Add item
        </button>
        {tried && errors.general && <div className="mt-3 text-[0.8125rem] text-[#D32F2F]">{errors.general}</div>}
        {errors.warning && d.items.length > 0 && <div className="mt-3 text-[0.8125rem] text-[#B45309]">Note: {errors.warning}</div>}
        <p className="mt-3 text-[0.8125rem] text-muted">
          Critical items are always mandatory. A critical Yes/No item answered No blocks submission of the checklist. Tick <strong>Helpdesk</strong> for facility items (cleaning, safety
          precautions such as barricading or isolation): when one is answered No, the person can press Raise Helpdesk Ticket. Leave it off for the vendor's own items (their tools, PPE, competence).
        </p>
      </div>
    </Modal>
  )
}

export function ChecklistMasterTab({ scope, onScope }: { scope: SiteScope; onScope: (s: SiteScope) => void }) {
  const masters = useStore((s) => s.masters)
  const updateMasters = useStore((s) => s.updateMasters)
  const [modal, setModal] = useState<{ edit?: ChecklistTemplate } | null>(null)
  const [view, setView] = useState<ChecklistTemplate | null>(null)
  const rows = useScoped(masters.checklists, scope)

  return (
    <>
      <HelpNote examples={['Fire extinguisher placed at site (Critical)', 'Area cleaned', 'Photo of the work area']}>
        The safety questions people answer. A <strong>Readiness</strong> checklist is filled before work is issued; a <strong>Work</strong> checklist when the job is finished.
        Mark an item <strong>Critical</strong> if a "No" answer must stop the permit. Tick <strong>Helpdesk</strong> on facility items (cleaning, safety precautions) so a "No" can be reported with the <strong>Raise Helpdesk Ticket</strong> button; leave it off for the vendor's own items. Use the ↑ ↓ arrows to change the order. After saving, link the checklist to a Nature of Work.
      </HelpNote>
      <SetupBar applied={scope} onApply={onScope} add={<AddButton label="Add Checklist" onClick={() => setModal({})} />} />
      <SummaryCard
        excel="checklist"
        rows={rows}
        rowKey={(c) => c.id}
        note="Changes apply to permits created afterwards."
        columns={[
          sNoColumn(),
          { key: 'view', header: 'View Detail', render: (c) => <ViewDetailLink onClick={() => setView(c)} /> },
          { key: 'name', header: 'Checklist Name', minWidth: 240, render: (c) => c.name },
          { key: 'kind', header: 'Type', render: (c) => (c.kind === 'readiness' ? 'Readiness' : 'Work') },
          { key: 'items', header: 'Items', render: (c) => `${c.items.length} (${c.items.filter((i) => i.critical).length} critical, ${c.items.filter((i) => i.helpdesk).length} Helpdesk)` },
          { key: 'used', header: 'Used By', minWidth: 200, render: (c) => checklistUsedBy(c.id, masters).map((t) => t.name).join(', ') || '-' },
          {
            key: 'status',
            header: 'Status',
            render: (c) => (
              <Toggle
                checked={c.active}
                label={`${c.name} active`}
                onChange={(v) => {
                  if (!v) {
                    const block = canDeactivateChecklist(c.id, masters)
                    if (block) return toast.error(block)
                  }
                  updateMasters((m) => ({ ...m, checklists: m.checklists.map((x) => (x.id === c.id ? { ...x, active: v } : x)) }))
                  toast.success(`${c.name} ${v ? 'activated' : 'deactivated'}.`)
                }}
              />
            ),
          },
          { key: 'act', header: 'Action', render: (c) => <EditLink onClick={() => setModal({ edit: c })} /> },
        ]}
      />
      {modal && <ChecklistEditor editing={modal.edit} onClose={() => setModal(null)} />}
      {view && (
        <DetailModal
          title={view.name}
          onClose={() => setView(null)}
          rows={[
            ['Type', view.kind === 'readiness' ? 'Readiness' : 'Work'],
            ['Status', view.active ? 'Active' : 'Inactive'],
            ['Used By', checklistUsedBy(view.id, masters).map((t) => t.name).join(', ') || '-'],
            ['Items', `${view.items.length} (${view.items.filter((i) => i.critical).length} critical, ${view.items.filter((i) => i.helpdesk).length} Helpdesk items)`],
          ]}
        >
          <ol className="mt-5 divide-y divide-line rounded-xl border border-line">
            {[...view.items]
              .sort((a, b) => a.order - b.order)
              .map((it, i) => (
                <li key={it.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-[0.875rem]">
                  <span className="w-6 text-muted">{i + 1}.</span>
                  <span className="flex-1">
                    {it.question}
                    {it.critical && <CriticalTag />}
                    {it.helpdesk && <HelpdeskTag />}
                  </span>
                  <span className="text-muted">
                    {ANSWER_TYPES.find((a) => a.value === it.answerType)?.label} · {it.mandatory ? 'Mandatory' : 'Optional'}
                  </span>
                </li>
              ))}
          </ol>
        </DetailModal>
      )}
    </>
  )
}
