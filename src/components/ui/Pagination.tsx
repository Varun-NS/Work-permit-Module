import { useEffect, useMemo, useState } from 'react'

export function usePagination<T>(rows: T[], initialSize = 10) {
  const [page, setPage] = useState(1)
  const [size, setSize] = useState(initialSize)
  const pages = Math.max(1, Math.ceil(rows.length / size))
  useEffect(() => {
    if (page > pages) setPage(pages)
  }, [page, pages])
  const current = Math.min(page, pages)
  const pageRows = useMemo(() => rows.slice((current - 1) * size, current * size), [rows, current, size])
  return {
    pageRows,
    startIndex: (current - 1) * size,
    props: { page: current, pages, size, total: rows.length, onPage: setPage, onSize: (s: number) => { setSize(s); setPage(1) } },
    reset: () => setPage(1),
  }
}

interface Props {
  page: number
  pages: number
  size: number
  total: number
  onPage: (p: number) => void
  onSize: (s: number) => void
}

export function Pagination({ page, pages, size, total, onPage, onSize }: Props) {
  const from = total === 0 ? 0 : (page - 1) * size + 1
  const to = Math.min(total, page * size)

  // windowed page numbers
  const nums: number[] = []
  const lo = Math.max(1, Math.min(page - 2, pages - 4))
  const hi = Math.min(pages, lo + 4)
  for (let i = lo; i <= hi; i++) nums.push(i)

  const linkCls = (disabled: boolean) => `px-2 text-[1.0625rem] ${disabled ? 'text-[#c4c4cc]' : 'text-navy hover:underline'}`

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line px-6 py-5">
      <div className="text-[1rem] text-ink">
        Showing {from} to {to} of {total} entries
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <span className="text-[1rem]">Display</span>
        <select
          value={size}
          onChange={(e) => onSize(Number(e.target.value))}
          className="wp-input h-[2.625rem] w-[5.625rem] text-navy"
        >
          {[10, 25, 50].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <div className="ml-4 flex items-center gap-1">
          <button className={linkCls(page === 1)} disabled={page === 1} onClick={() => onPage(page - 1)}>
            « &nbsp;Prev
          </button>
          {nums.map((n) => (
            <button
              key={n}
              onClick={() => onPage(n)}
              className={`h-[2.375rem] min-w-[2.375rem] rounded-sm px-2 text-[1rem] ${n === page ? 'bg-navy text-white' : 'text-navy hover:bg-lavender'}`}
            >
              {n}
            </button>
          ))}
          <button className={linkCls(page === pages)} disabled={page === pages} onClick={() => onPage(page + 1)}>
            Next&nbsp; »
          </button>
        </div>
      </div>
    </div>
  )
}
