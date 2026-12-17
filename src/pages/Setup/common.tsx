import { useState, type ReactNode } from 'react'
import { Eye, Info, Lightbulb, Plus, SquarePen } from 'lucide-react'
import { Card, CardHeader } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Field, Select } from '../../components/ui/Field'
import { DataTable, type Column } from '../../components/ui/DataTable'
import { Pagination, usePagination } from '../../components/ui/Pagination'
import { Modal } from '../../components/ui/Modal'
import { Toggle, Tooltip } from '../../components/ui/misc'
import { ErrorBox } from '../PermitDetail/modals/shared'
import { useStore } from '../../store/useStore'
import type { SetupTab } from '../../components/layout/nav'
import { ExcelTools } from './ExcelTools'

export interface SiteScope {
  group: string
  site: string
}

/** Group / Site selectors with Search and Reset, plus the tab's primary "+ Add" button on the right. */
export function SetupBar({ applied, onApply, add }: { applied: SiteScope; onApply: (s: SiteScope) => void; add?: ReactNode }) {
  const site = useStore((s) => s.masters.site)
  const [draft, setDraft] = useState<SiteScope>(applied)
  const [error, setError] = useState('')
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <form
        className="flex flex-wrap items-end gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (!draft.group) return setError('Select a group')
          setError('')
          onApply(draft)
        }}
      >
        <Field label="Group" required error={error || undefined} className="w-[18.75rem] max-w-full">
          <Select value={draft.group} onChange={(e) => setDraft({ group: e.target.value, site: '' })} options={[{ value: site.group, label: site.group }]} invalid={!!error} />
        </Field>
        <Field label="Site" className="w-[18.75rem] max-w-full">
          <Select
            value={draft.site}
            disabled={!draft.group}
            onChange={(e) => setDraft((d) => ({ ...d, site: e.target.value }))}
            placeholder="All sites"
            options={[{ value: site.code, label: `${site.code} ${site.name}` }]}
          />
        </Field>
        <Button type="submit" className="min-w-[8.125rem]">
          Search
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            const d = { group: site.group, site: '' }
            setDraft(d)
            setError('')
            onApply(d)
          }}
        >
          Reset
        </Button>
      </form>
      {add}
    </div>
  )
}

export function AddButton({ label, onClick, disabledReason }: { label: string; onClick: () => void; disabledReason?: string }) {
  return (
    <Tooltip text={disabledReason}>
      <Button icon={<Plus size={20} strokeWidth={3} />} onClick={onClick} disabled={!!disabledReason}>
        {label}
      </Button>
    </Tooltip>
  )
}

/** "Summary (n)" card with a paginated lavender-header table and the section's Excel download / upload links. */
export function SummaryCard<T>({ rows, columns, rowKey, empty, note, excel }: { rows: T[]; columns: Column<T>[]; rowKey: (r: T) => string; empty?: string; note?: ReactNode; excel: SetupTab }) {
  const { pageRows, startIndex, props } = usePagination(rows)
  return (
    <Card>
      <CardHeader
        title={
          <>
            Summary ({rows.length}){note && <span className="ml-4 text-[0.8125rem] text-muted">{note}</span>}
          </>
        }
        right={<ExcelTools tab={excel} />}
      />
      <DataTable columns={columns} rows={pageRows} rowKey={rowKey} startIndex={startIndex} empty={empty} compact />
      <Pagination {...props} />
    </Card>
  )
}

export const sNoColumn = <T,>(): Column<T> => ({ key: 'sno', header: 'S.No', render: (_r, i) => i + 1, minWidth: 70 })

export function ViewDetailLink({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex items-center gap-2 whitespace-nowrap text-[0.9375rem] text-navy hover:underline">
      <Eye size={18} /> View Detail
    </button>
  )
}

export function EditLink({ onClick, label = 'Edit' }: { onClick: () => void; label?: string }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex items-center gap-1.5 whitespace-nowrap text-[0.9375rem] text-ink hover:text-navy">
      <SquarePen size={17} /> {label}
    </button>
  )
}

/** Read-only detail modal (label / value rows). */
export function DetailModal({ title, rows, onClose, children }: { title: string; rows: [string, ReactNode][]; onClose: () => void; children?: ReactNode }) {
  return (
    <Modal open onClose={onClose} title={title} icon={<Info size={20} />} size="lg" footer={<Button size="sm" onClick={onClose}>OK</Button>}>
      <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt className="text-[0.8125rem] text-muted">{k}</dt>
            <dd className="mt-0.5 text-[0.9375rem] font-semibold text-ink">{v === '' || v == null ? '-' : v}</dd>
          </div>
        ))}
      </dl>
      {children}
    </Modal>
  )
}

export function SourceTag({ source }: { source: 'documented' | 'proposed' }) {
  return source === 'documented' ? (
    <span className="rounded bg-[#E8F5E9] px-2 py-0.5 text-[0.75rem] font-semibold text-[#2E7D32]">Helix guide</span>
  ) : (
    <span className="rounded bg-[#EDE7F6] px-2 py-0.5 text-[0.75rem] font-semibold text-[#5E35B1]">Proposed</span>
  )
}

/** Applies the site scope: all masters belong to the single demo site. */
export function useScoped<T>(rows: T[], scope: SiteScope): T[] {
  const code = useStore((s) => s.masters.site.code)
  const group = useStore((s) => s.masters.site.group)
  if (scope.group && scope.group !== group) return []
  if (scope.site && scope.site !== code) return []
  return rows
}

/** Plain-language explanation shown at the top of each Setup screen. */
export function HelpNote({ children, examples }: { children: ReactNode; examples?: string[] }) {
  const [open, setOpen] = useState(true)
  return (
    <div className="mb-5 rounded-xl border border-[#d9dbf3] bg-[#F7F7FD] px-5 py-3.5">
      <div className="flex items-start gap-3">
        <Lightbulb size={19} className="mt-0.5 shrink-0 text-[#B38600]" />
        <div className="min-w-0 flex-1 text-[0.875rem] leading-relaxed text-ink">
          <div className="flex items-center justify-between gap-3">
            <span className="font-semibold text-navy">What is this?</span>
            <button type="button" onClick={() => setOpen((o) => !o)} className="text-[0.8125rem] text-muted hover:text-navy">
              {open ? 'Hide tips' : 'Show tips'}
            </button>
          </div>
          {open && (
            <>
              <div className="mt-1">{children}</div>
              {examples && examples.length > 0 && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="text-[0.8125rem] text-muted">Examples:</span>
                  {examples.map((x) => (
                    <span key={x} className="rounded-full border border-line bg-white px-2.5 py-0.5 text-[0.8125rem]">
                      {x}
                    </span>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

/** Standard Add / Edit pop-up for Setup lists: error summary next to Save, Enter submits. */
export function FormModal({
  title,
  icon,
  editing,
  tried,
  errorCount,
  blockMessage,
  onSave,
  onClose,
  children,
  size = 'lg',
}: {
  title: string
  icon: ReactNode
  editing: boolean
  tried: boolean
  errorCount: number
  blockMessage?: string
  onSave: () => void
  onClose: () => void
  children: ReactNode
  size?: 'sm' | 'md' | 'lg' | 'xl'
}) {
  const showError = (tried && errorCount > 0) || !!blockMessage
  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      icon={icon}
      size={size}
      footer={
        <>
          {showError && (
            <div className="w-full sm:mr-auto sm:w-auto sm:flex-1">
              <ErrorBox>{blockMessage || `${errorCount} field${errorCount === 1 ? ' needs' : 's need'} attention (see the red messages).`}</ErrorBox>
            </div>
          )}
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" onClick={onSave}>
            {editing ? 'Update' : 'Save'}
          </Button>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          onSave()
        }}
      >
        {children}
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  )
}

/** Active / Inactive switch used in Setup forms. */
export function StatusField({ active, onChange, onText = 'Active: shown in dropdowns', offText = 'Inactive: hidden from dropdowns (old permits keep it)' }: { active: boolean; onChange: (v: boolean) => void; onText?: string; offText?: string }) {
  return (
    <Field label="Status" group>
      <div className="flex min-h-[2.875rem] items-center gap-3">
        <Toggle checked={active} onChange={onChange} label="Active" />
        <span className="text-[0.875rem] text-muted">{active ? onText : offText}</span>
      </div>
    </Field>
  )
}
