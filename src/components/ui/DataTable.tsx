import type { ReactNode } from 'react'

export interface Column<T> {
  key: string
  header: ReactNode
  render: (row: T, index: number) => ReactNode
  className?: string
  headerClassName?: string
  minWidth?: number
}

interface Props<T> {
  columns: Column<T>[]
  rows: T[]
  rowKey: (row: T) => string
  onRowClick?: (row: T) => void
  empty?: ReactNode
  /** Offset for S.No style indexes when paginated. */
  startIndex?: number
  compact?: boolean
}

export function DataTable<T>({ columns, rows, rowKey, onRowClick, empty = 'No records found', startIndex = 0, compact }: Props<T>) {
  const pad = compact ? 'px-4 py-3' : 'px-[1.125rem] py-5'
  return (
    <div className="wp-scroll overflow-x-auto">
      <table className="w-full border-collapse text-left text-[0.9375rem]">
        <thead>
          <tr className="bg-lavender">
            {columns.map((c) => (
              <th
                key={c.key}
                className={`whitespace-nowrap px-[1.125rem] py-5 text-[1rem] font-bold text-ink ${c.headerClassName ?? ''}`}
                style={c.minWidth ? { minWidth: `${c.minWidth / 16}rem` } : undefined}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td colSpan={columns.length} className="px-6 py-12 text-center text-muted">
                {empty}
              </td>
            </tr>
          )}
          {rows.map((row, i) => (
            <tr
              key={rowKey(row)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={`border-b border-line align-top last:border-b-0 ${onRowClick ? 'cursor-pointer hover:bg-[#FAFAFD]' : ''}`}
            >
              {columns.map((c) => (
                <td key={c.key} className={`${pad} ${c.className ?? ''}`} style={c.minWidth ? { minWidth: `${c.minWidth / 16}rem` } : undefined}>
                  {c.render(row, startIndex + i)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
