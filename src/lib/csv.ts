type Cell = string | number | null | undefined

/** Typed text starting with = + - @ would run as a formula in Excel; a leading ' keeps it text. */
const safe = (s: string) => (/^[=+\-@\t\r]./s.test(s) && !/^[+-]?\d+(\.\d+)?$/.test(s) ? `'${s}` : s)

const esc = (v: Cell) => {
  const s = v == null ? '' : typeof v === 'string' ? safe(v) : String(v)
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function toCsv(header: string[], rows: Cell[][]): string {
  return [header, ...rows].map((r) => r.map(esc).join(',')).join('\r\n')
}

/** Triggers a browser download. */
export function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** BOM added so Excel opens UTF-8 correctly. */
export const downloadCsv = (filename: string, csv: string) => downloadBlob(filename, new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }))
