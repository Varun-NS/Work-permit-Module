import type { WorkPermit } from '../../../types'
import { DataTable } from '../../../components/ui/DataTable'
import { StatusText } from '../../../components/ui/misc'
import { fmtDateTime } from '../../../lib/time'

/** Read-only, newest first. The log itself is append-only in the state machine. */
export function StatusLogsTab({ permit }: { permit: WorkPermit }) {
  const rows = [...permit.statusLog].reverse()
  return (
    <div className="overflow-hidden rounded-xl border border-line">
      <DataTable
        compact
        rows={rows}
        rowKey={(l) => l.id}
        columns={[
          { key: 'at', header: 'Date & Time', minWidth: 150, render: (l) => fmtDateTime(l.at) },
          { key: 'action', header: 'Action', minWidth: 200, render: (l) => <span className="font-semibold">{l.action}</span> },
          { key: 'from', header: 'From Status', minWidth: 150, render: (l) => (l.from ? <StatusText status={l.from} className="whitespace-nowrap text-[0.9375rem]" /> : <span className="text-muted">-</span>) },
          { key: 'to', header: 'To Status', minWidth: 150, render: (l) => <StatusText status={l.to} className="whitespace-nowrap text-[0.9375rem]" /> },
          {
            key: 'by',
            header: 'By',
            minWidth: 210,
            render: (l) => (
              <div>
                <div>{l.byName}</div>
                <div className="text-[0.8125rem] text-muted">{l.byRole}</div>
              </div>
            ),
          },
          { key: 'comment', header: 'Comment', minWidth: 260, render: (l) => l.comment ?? <span className="text-muted">-</span> },
        ]}
      />
    </div>
  )
}
