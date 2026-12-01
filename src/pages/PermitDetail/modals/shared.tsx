import type { ReactNode } from 'react'
import { TriangleAlert } from 'lucide-react'
import type { WorkPermit } from '../../../types'
import { SummaryBox } from '../../../components/ui/Modal'
import { useLookups } from '../../../store/lookups'

/** Grey summary box: description, reference, vendor (as in the Helix action pop-ups). */
export function PermitSummary({ permit }: { permit: WorkPermit }) {
  const L = useLookups()
  return (
    <SummaryBox
      rows={[
        { value: permit.title, bold: true },
        { label: 'Reference', value: permit.reference },
        { label: 'Vendor', value: L.vendor(permit.vendorId)?.name ?? '-' },
      ]}
    />
  )
}

export function ErrorBox({ children }: { children: ReactNode }) {
  if (!children) return null
  return (
    <div role="alert" className="flex gap-2 rounded-lg border border-[#f5c2c2] bg-[#fdecec] px-4 py-3 text-[0.875rem] text-[#B71C1C]">
      <TriangleAlert size={18} className="mt-0.5 shrink-0" />
      <div>{children}</div>
    </div>
  )
}

/** Yes / No segmented toggle used in checklists. */
export function YesNo({ value, onChange, name }: { value: string; onChange: (v: 'Yes' | 'No') => void; name: string }) {
  return (
    <div role="radiogroup" aria-label={name} className="inline-flex overflow-hidden rounded-md border border-[#c9cae3]">
      {(['Yes', 'No'] as const).map((v) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          onClick={() => onChange(v)}
          className={`min-w-[4rem] px-4 py-2 text-[0.875rem] font-semibold transition-colors ${
            value === v ? (v === 'Yes' ? 'bg-navy text-white' : 'bg-[#C62828] text-white') : 'bg-white text-[#555] hover:bg-lavender'
          }`}
        >
          {v}
        </button>
      ))}
    </div>
  )
}

export function CriticalTag() {
  return <span className="ml-2 inline-block rounded bg-[#fdecec] px-1.5 py-0.5 align-middle text-[0.6875rem] font-bold uppercase tracking-wide text-[#C62828]">Critical</span>
}
