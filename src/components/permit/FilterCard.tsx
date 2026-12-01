import { useState } from 'react'
import { Bookmark, Trash2 } from 'lucide-react'
import type { PermitFilter } from '../../types'
import { Card } from '../ui/Card'
import { Button } from '../ui/Button'
import { Field, Input, Select } from '../ui/Field'
import { Dropdown } from '../ui/Dropdown'
import { Modal } from '../ui/Modal'
import { toast } from '../ui/Toast'
import { useStore } from '../../store/useStore'
import { emptyFilter, filterError, activeFilterCount } from '../../store/filters'
import { ALL_STATUSES } from '../../lib/status'
import { PROFILES } from '../../data/profiles'

interface Props {
  value: PermitFilter
  onChange: (f: PermitFilter) => void
  /** Apply the given filter to the results. */
  onSearch: (f: PermitFilter) => void
}

/** Filter card in the SoCampus Helpdesk layout: 4-column grid, saved filters on the left, actions on the right. */
export function FilterCard({ value: f, onChange, onSearch }: Props) {
  const masters = useStore((s) => s.masters)
  const savedFilters = useStore((s) => s.savedFilters)
  const saveFilter = useStore((s) => s.saveFilter)
  const deleteFilter = useStore((s) => s.deleteFilter)
  const [saveOpen, setSaveOpen] = useState(false)
  const [name, setName] = useState('')
  const [nameError, setNameError] = useState('')
  const [triedSearch, setTriedSearch] = useState(false)

  const set = <K extends keyof PermitFilter>(k: K, v: PermitFilter[K]) => onChange({ ...f, [k]: v })
  const dateError = filterError(f)
  const opts = <T extends { id: string; name: string }>(list: T[]) => list.map((x) => ({ value: x.id, label: x.name }))

  const search = () => {
    setTriedSearch(true)
    if (dateError) return
    onSearch(f)
  }

  const submitSave = () => {
    const n = name.trim()
    if (!n) return setNameError('Enter a name for this filter')
    if (savedFilters.some((s) => s.name.toLowerCase() === n.toLowerCase())) return setNameError('A saved filter with this name already exists')
    saveFilter(n, f)
    toast.success(`Filter "${n}" saved`)
    setSaveOpen(false)
  }

  return (
    <Card className="mb-8 px-5 py-7 sm:px-12">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          search()
        }}
      >
        <div className="grid gap-x-11 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Select Site Name">
            <Select
              value={f.site}
              onChange={(e) => set('site', e.target.value)}
              placeholder="All sites"
              options={[{ value: masters.site.code, label: `${masters.site.code} - ${masters.site.name}` }]}
            />
          </Field>
          <Field label="Permit Type">
            <Select value={f.permitTypeId} onChange={(e) => set('permitTypeId', e.target.value)} options={opts(masters.permitTypes)} />
          </Field>
          <Field label="Type of Work">
            <Select value={f.typeOfWorkId} onChange={(e) => set('typeOfWorkId', e.target.value)} options={opts(masters.typesOfWork)} />
          </Field>
          <Field label="Type of Request">
            <Select
              value={f.typeOfRequest}
              onChange={(e) => set('typeOfRequest', e.target.value)}
              options={[
                { value: 'Normal', label: 'Normal' },
                { value: 'Emergency', label: 'Emergency' },
              ]}
            />
          </Field>
          <Field label="Status">
            <Select value={f.status} onChange={(e) => set('status', e.target.value)} options={ALL_STATUSES.map((s) => ({ value: s, label: s }))} />
          </Field>
          <Field label="Permit Id">
            <Input value={f.permitId} onChange={(e) => set('permitId', e.target.value)} placeholder="Enter permit id here..." />
          </Field>
          <Field label="Vendor">
            <Select value={f.vendorId} onChange={(e) => set('vendorId', e.target.value)} options={opts(masters.vendors)} />
          </Field>
          <Field label="Date Wise">
            <Select
              value={f.dateWise}
              placeholder={false}
              onChange={(e) => set('dateWise', e.target.value as PermitFilter['dateWise'])}
              options={[
                { value: 'plannedStart', label: 'Planned Start' },
                { value: 'createdOn', label: 'Created On' },
              ]}
            />
          </Field>
          <Field label="From">
            <Input type="date" value={f.from} onChange={(e) => set('from', e.target.value)} max={f.to || undefined} />
          </Field>
          <Field label="To" error={triedSearch || (f.from && f.to) ? dateError ?? undefined : undefined}>
            <Input type="date" value={f.to} onChange={(e) => set('to', e.target.value)} min={f.from || undefined} invalid={!!dateError} />
          </Field>
          <Field label="Requestor">
            <Select value={f.requesterId} onChange={(e) => set('requesterId', e.target.value)} options={PROFILES.map((p) => ({ value: p.id, label: p.name }))} />
          </Field>
          <Field label="Asset">
            <Select value={f.assetId} onChange={(e) => set('assetId', e.target.value)} options={opts(masters.assets)} />
          </Field>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
          <Dropdown
            align="left"
            placement="up"
            panelClassName="w-[20rem]"
            trigger={(_o, toggle) => (
              <Button variant="secondary" onClick={toggle}>
                Saved Filters{savedFilters.length ? ` (${savedFilters.length})` : ''}
              </Button>
            )}
          >
            {(close) => (
              <div className="max-h-[20rem] overflow-y-auto">
                {savedFilters.length === 0 && (
                  <div className="px-4 py-6 text-center text-[0.875rem] text-muted">No saved filters yet. Set some fields and click "Save Filter".</div>
                )}
                {savedFilters.map((s) => (
                  <div key={s.id} className="flex items-center gap-2 px-2 hover:bg-lavender">
                    <button
                      type="button"
                      className="flex min-w-0 flex-1 items-center gap-3 px-2 py-2.5 text-left"
                      onClick={() => {
                        onChange(s.values)
                        onSearch(s.values)
                        close()
                        toast.info(`Saved filter "${s.name}" applied`)
                      }}
                    >
                      <Bookmark size={16} className="shrink-0 text-navy" />
                      <span className="min-w-0">
                        <span className="block truncate text-[0.9375rem] text-ink">{s.name}</span>
                        <span className="block text-[0.75rem] text-muted">
                          {activeFilterCount(s.values)} field{activeFilterCount(s.values) === 1 ? '' : 's'}
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete saved filter ${s.name}`}
                      className="rounded-full p-2 text-muted hover:bg-white hover:text-[#C62828]"
                      onClick={() => {
                        deleteFilter(s.id)
                        toast.info(`Saved filter "${s.name}" deleted`)
                      }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Dropdown>
          <div className="flex flex-wrap gap-3">
            <Button
              variant="secondary"
              onClick={() => {
                if (activeFilterCount(f) === 0) return toast.warning('Set at least one filter field before saving.')
                setName('')
                setNameError('')
                setSaveOpen(true)
              }}
            >
              Save Filter
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                const e = emptyFilter()
                onChange(e)
                onSearch(e)
                setTriedSearch(false)
              }}
            >
              Reset
            </Button>
            <Button type="submit" className="min-w-[8.75rem]">
              Search
            </Button>
          </div>
        </div>
      </form>

      <Modal
        open={saveOpen}
        onClose={() => setSaveOpen(false)}
        title="Save Filter"
        icon={<Bookmark size={20} />}
        size="sm"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setSaveOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" onClick={submitSave}>
              Save
            </Button>
          </>
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault()
            submitSave()
          }}
        >
          <Field label="Filter name" required error={nameError}>
            <Input
              autoFocus
              value={name}
              maxLength={40}
              invalid={!!nameError}
              onChange={(e) => {
                setName(e.target.value)
                setNameError('')
              }}
              placeholder="e.g. Hot work this week"
            />
          </Field>
          <p className="mt-3 text-[0.8125rem] text-muted">Saved filters are kept in this browser and survive a demo data reset.</p>
        </form>
      </Modal>
    </Card>
  )
}
