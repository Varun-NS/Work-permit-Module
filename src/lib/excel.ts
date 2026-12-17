/** Reading and writing the Setup .xlsx files. ExcelJS is large, so it is loaded only when one of the buttons is used. */
import type { CellValue, Worksheet } from 'exceljs'
import type { Cells, ReadSheet, SheetColumn, SheetContext, SheetDef } from '../store/setupSheets'

const load = async () => (await import('exceljs')).default

const NAVY = 'FF2E3192'
const LAVENDER = 'FFE8E9F5'
const BLANK_ROWS = 500
const FONT = { name: 'Calibri', size: 11 }

const headerText = (c: SheetColumn) => c.header + (c.required ? ' *' : '')

/** Navy-on-lavender heading row, like the tables on screen. */
function styleHeader(ws: Worksheet, row: number, count: number) {
  const r = ws.getRow(row)
  r.height = 24
  for (let i = 1; i <= count; i++) {
    const cell = r.getCell(i)
    cell.font = { ...FONT, bold: true, color: { argb: NAVY } }
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: LAVENDER } }
    cell.alignment = { vertical: 'middle', wrapText: true }
    cell.border = { bottom: { style: 'thin', color: { argb: 'FF8F91C9' } } }
  }
}

/** Build the section's workbook: the data sheet, an Instructions sheet and the (hidden) dropdown lists. */
export async function buildSetupFile(def: SheetDef, rows: Cells[], c: SheetContext): Promise<Blob> {
  const ExcelJS = await load()
  const wb = new ExcelJS.Workbook()
  wb.creator = 'SoCampus Work Permit'
  wb.created = new Date()

  const ws = wb.addWorksheet(def.sheet, { views: [{ state: 'frozen', ySplit: 1 }] })
  const info = wb.addWorksheet('Instructions')
  const lists = wb.addWorksheet('Lists', { state: 'hidden' })

  // Data sheet
  ws.columns = def.columns.map((col) => ({
    key: col.key,
    width: col.width,
    // Text format keeps mobile numbers, codes and times exactly as typed
    style: { numFmt: col.numeric ? '0' : '@', alignment: { vertical: 'top' as const, wrapText: col.width >= 50 } },
  }))
  ws.getRow(1).values = def.columns.map(headerText)
  styleHeader(ws, 1, def.columns.length)
  for (const cells of rows) {
    const r = ws.addRow(Object.fromEntries(def.columns.map((col) => [col.key, cells[col.key] ? (col.numeric ? Number(cells[col.key]) : cells[col.key]) : null])))
    def.columns.forEach((col, i) => col.info && (r.getCell(i + 1).font = { ...FONT, italic: true, color: { argb: 'FF6B6B80' } }))
  }

  // Dropdowns
  const last = rows.length + 1 + BLANK_ROWS
  let listCol = 0
  def.columns.forEach((col, i) => {
    const options = col.options?.(c) ?? []
    if (!options.length) return
    listCol += 1
    lists.getColumn(listCol).values = [col.header, ...options]
    const from = lists.getColumn(listCol).letter
    const at = ws.getColumn(i + 1).letter
    // Range form is supported by ExcelJS but missing from its type definitions
    ;(ws as unknown as { dataValidations: { add: (range: string, v: object) => void } }).dataValidations.add(`${at}2:${at}${last}`, {
      type: 'list',
      allowBlank: true,
      formulae: [`Lists!$${from}$2:$${from}$${options.length + 1}`],
      showErrorMessage: true,
      errorTitle: col.header,
      error: 'Choose a value from the list.',
    })
  })

  // Instructions
  info.columns = [{ width: 30 }, { width: 14 }, { width: 78 }, { width: 44 }, ...Array.from({ length: Math.max(0, def.columns.length - 4) }, () => ({ width: 20 }))]
  info.addRow([`${def.title}: how to fill this file`]).getCell(1).font = { ...FONT, bold: true, size: 14, color: { argb: NAVY } }
  const steps = [
    `Fill the "${def.sheet}" sheet, one row per ${def.sheet === 'Checklists' ? 'question' : def.noun}. Keep the heading row as it is. Columns marked * are required.`,
    `Save as .xlsx, then open Setup › ${def.title} and click Upload Excel. You see every change before anything is saved.`,
    def.templateRows
      ? 'Each row is one setting. Fill in only the ones you want to change: blank cells and deleted rows keep the current choice. New settings cannot be added.'
      : `Rows are matched by "${def.columns[0].header}": a match is updated, anything else is added. Nothing is deleted, and records not in the file stay as they are.`,
    ...def.notes,
  ]
  steps.forEach((s, i) => info.addRow([`${i + 1}. ${s}`]))
  info.addRow([])
  const cols = info.addRow(['Column', 'Required', 'What to enter', 'Allowed values'])
  styleHeader(info, cols.number, 4)
  for (const col of def.columns) {
    const options = col.options?.(c) ?? []
    const r = info.addRow([col.header, col.info ? '-' : col.required ? 'Yes' : 'No', col.help, options.length > 6 ? 'See the dropdown in the column' : options.join(', ')])
    r.alignment = { wrapText: true, vertical: 'top' }
  }
  info.addRow([])
  info.addRow([`Example${def.examples.length === 1 ? '' : 's'} (for reference; only the "${def.sheet}" sheet is uploaded)`]).getCell(1).font = { ...FONT, bold: true, color: { argb: NAVY } }
  const shown = def.columns.filter((col) => !col.info)
  const ex = info.addRow(shown.map(headerText))
  styleHeader(info, ex.number, shown.length)
  for (const e of def.examples) info.addRow(shown.map((col) => e[col.key] ?? '')).alignment = { wrapText: true, vertical: 'top' }

  const buffer = await wb.xlsx.writeBuffer()
  return new Blob([buffer as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}

const two = (n: number) => String(n).padStart(2, '0')

/** Any Excel cell as the text a person sees. */
function cellText(v: CellValue): string {
  if (v === null || v === undefined) return ''
  if (v instanceof Date) {
    if (Number.isNaN(v.getTime())) return ''
    // A cell holding only a time is stored as a date in 1899/1900
    return v.getUTCFullYear() < 1901 ? `${two(v.getUTCHours())}:${two(v.getUTCMinutes())}` : `${two(v.getUTCDate())}-${two(v.getUTCMonth() + 1)}-${v.getUTCFullYear()}`
  }
  if (typeof v === 'boolean') return v ? 'Yes' : 'No'
  if (typeof v !== 'object') return String(v)
  if ('richText' in v) return v.richText.map((t) => t.text).join('')
  if ('error' in v) return v.error
  if ('hyperlink' in v) return cellText(v.text as CellValue)
  if ('result' in v) return cellText(v.result as CellValue)
  return ''
}

export const MAX_FILE_MB = 5

/** Read an .xlsx file into plain text rows. Throws a message that can be shown to the user. */
export async function readSetupFile(file: File): Promise<ReadSheet[]> {
  if (!/\.xlsx$/i.test(file.name)) throw new Error('Choose an Excel file ending in .xlsx. For .xls or .csv, open it in Excel and use Save As › Excel Workbook (.xlsx).')
  if (file.size > MAX_FILE_MB * 1024 * 1024) throw new Error(`The file is larger than ${MAX_FILE_MB} MB. Remove pictures or extra sheets and try again.`)
  const ExcelJS = await load()
  const wb = new ExcelJS.Workbook()
  try {
    await wb.xlsx.load(await file.arrayBuffer())
  } catch {
    throw new Error('This file could not be read. It may be damaged or password-protected. Save it again as .xlsx and retry.')
  }
  return wb.worksheets
    .filter((ws) => ws.name !== 'Lists' && ws.name !== 'Instructions')
    .map((ws) => {
      const sheet: ReadSheet = { name: ws.name, headers: {}, rows: [] }
      ws.eachRow((r, n) => {
        const values: Record<number, string> = {}
        r.eachCell((cell, i) => {
          const text = cellText(cell.value)
          if (text.trim()) values[i] = text
        })
        if (n === 1) sheet.headers = values
        else if (Object.keys(values).length) sheet.rows.push({ row: n, values })
      })
      return sheet
    })
}
