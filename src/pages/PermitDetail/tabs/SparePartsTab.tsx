import type { WorkPermit } from '../../../types'
import { DataTable } from '../../../components/ui/DataTable'
import { EmptyState } from '../../../components/ui/misc'

export function SparePartsTab({ permit }: { permit: WorkPermit }) {
  if (permit.spareParts.length === 0)
    return <EmptyState title="No spare parts recorded">Spare parts are recorded with the work checklist.</EmptyState>
  return (
    <div className="overflow-hidden rounded-xl border border-line">
      <DataTable
        compact
        rows={permit.spareParts}
        rowKey={(s) => s.id}
        columns={[
          { key: 'n', header: 'S.No', render: (_s, i) => i + 1 },
          { key: 'part', header: 'Part', minWidth: 260, render: (s) => s.part },
          { key: 'alloc', header: 'Allocated Quantity', render: (s) => s.allocated },
          { key: 'used', header: 'Used Quantity', render: (s) => s.used },
          { key: 'bal', header: 'Returned', render: (s) => s.allocated - s.used },
        ]}
      />
    </div>
  )
}
