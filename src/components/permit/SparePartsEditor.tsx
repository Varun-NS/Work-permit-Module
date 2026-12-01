import { Plus, Trash2 } from 'lucide-react'
import type { SparePart } from '../../types'
import { Input } from '../ui/Field'
import { uid } from '../../lib/ids'

export type SparePartErrors = Record<string, string>

/** Row-level checks mirroring the state machine (part name, non-negative, used <= allocated). */
export function sparePartErrors(rows: SparePart[]): SparePartErrors {
  const out: SparePartErrors = {}
  for (const r of rows) {
    if (!r.part.trim()) out[r.id] = 'Enter the part name'
    else if (!Number.isInteger(r.allocated) || !Number.isInteger(r.used) || r.allocated < 0 || r.used < 0) out[r.id] = 'Quantities must be whole numbers, 0 or more'
    else if (r.used > r.allocated) out[r.id] = 'Used quantity is more than allocated'
  }
  return out
}

const num = (v: string) => (v === '' ? 0 : Math.max(0, Math.floor(Number(v.replace(/\D/g, '')) || 0)))

/** Editable spare parts table (stacks into cards on phones). */
export function SparePartsEditor({ rows, onChange, errors }: { rows: SparePart[]; onChange: (rows: SparePart[]) => void; errors: SparePartErrors }) {
  const update = (id: string, patch: Partial<SparePart>) => onChange(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)))
  return (
    <div>
      <div className="hidden grid-cols-[1fr_130px_130px_40px] gap-3 rounded-t-lg bg-lavender px-3 py-2.5 text-[0.875rem] font-bold sm:grid">
        <span>
          Part <span className="text-[#E53935]">*</span>
        </span>
        <span>Allocated Quantity</span>
        <span>Used Quantity</span>
        <span />
      </div>
      {rows.length === 0 && <div className="rounded-b-lg border border-line px-3 py-4 text-center text-[0.875rem] text-muted sm:border-t-0">No spare parts used. Add a row if parts were consumed.</div>}
      <div className="space-y-3 sm:space-y-0">
        {rows.map((r, i) => (
          <div key={r.id} className="rounded-lg border border-line p-3 sm:rounded-none sm:border-x sm:border-b sm:border-t-0 sm:px-3 sm:py-2.5">
            <div className="grid grid-cols-2 items-center gap-3 sm:grid-cols-[1fr_130px_130px_40px]">
              <label className="col-span-2 sm:col-span-1">
                <span className="mb-1 block text-[0.8125rem] text-muted sm:hidden">Part {i + 1}</span>
                <Input className="h-[2.5rem]" value={r.part} maxLength={80} placeholder="e.g. V-belt B-52" onChange={(e) => update(r.id, { part: e.target.value })} invalid={!!errors[r.id] && !r.part.trim()} aria-label={`Part ${i + 1}`} />
              </label>
              <label>
                <span className="mb-1 block text-[0.8125rem] text-muted sm:hidden">Allocated</span>
                <Input className="h-[2.5rem]" inputMode="numeric" value={String(r.allocated)} onChange={(e) => update(r.id, { allocated: num(e.target.value) })} aria-label={`Allocated quantity ${i + 1}`} />
              </label>
              <label>
                <span className="mb-1 block text-[0.8125rem] text-muted sm:hidden">Used</span>
                <Input
                  className="h-[2.5rem]"
                  inputMode="numeric"
                  value={String(r.used)}
                  onChange={(e) => update(r.id, { used: num(e.target.value) })}
                  invalid={r.used > r.allocated}
                  aria-label={`Used quantity ${i + 1}`}
                />
              </label>
              <button
                type="button"
                aria-label={`Remove part ${i + 1}`}
                onClick={() => onChange(rows.filter((x) => x.id !== r.id))}
                className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-md p-2 text-[0.875rem] text-muted hover:bg-[#fdecec] hover:text-[#C62828] sm:col-span-1"
              >
                <Trash2 size={17} />
                <span className="sm:hidden">Remove</span>
              </button>
            </div>
            {errors[r.id] && <div className="mt-1.5 text-[0.8125rem] text-[#D32F2F]">{errors[r.id]}</div>}
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={() => onChange([...rows, { id: uid('sp_'), part: '', allocated: 1, used: 0 }])}
        className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-navy px-4 py-1.5 text-[0.875rem] text-navy hover:bg-lavender"
      >
        <Plus size={15} /> Add row
      </button>
    </div>
  )
}
