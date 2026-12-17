/** Download Data, Download Template and Upload Excel for a Setup section, with a preview before anything is saved. */
import { useRef, useState } from 'react'
import { CircleAlert, Download, FileSpreadsheet, TriangleAlert, Upload } from 'lucide-react'
import type { SetupTab } from '../../components/layout/nav'
import { Modal } from '../../components/ui/Modal'
import { Button } from '../../components/ui/Button'
import { toast } from '../../components/ui/Toast'
import { showSuccess } from '../../components/ui/SuccessDialog'
import { useStore } from '../../store/useStore'
import { SETUP_SHEETS, pickRows, type SheetDef, type UploadChange, type UploadResult } from '../../store/setupSheets'
import { fmtDate } from '../../lib/time'
import { now } from '../../lib/clock'
import { downloadBlob } from '../../lib/csv'

type Outcome = { file: string; problem: string } | { file: string; problem?: undefined; result: UploadResult; ignored: string[] }

const MAX_LISTED = 200
const CHANGE_STYLE: Record<UploadChange['change'], [string, string]> = {
  new: ['New', 'bg-[#E8F5E9] text-[#2E7D32]'],
  updated: ['Updated', 'bg-[#E3F2FD] text-[#1565C0]'],
  unchanged: ['No change', 'bg-page text-[#555]'],
}

export function ExcelTools({ tab }: { tab: SetupTab }) {
  const def = SETUP_SHEETS[tab]
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState<'data' | 'template' | 'upload' | null>(null)
  const [outcome, setOutcome] = useState<Outcome | null>(null)

  const context = () => {
    const { masters, settings, profileId } = useStore.getState()
    return { masters, settings, profileId }
  }

  const download = async (kind: 'data' | 'template') => {
    setBusy(kind)
    try {
      const c = context()
      const rows = kind === 'data' ? def.rows(c) : (def.templateRows?.(c) ?? [])
      const { buildSetupFile } = await import('../../lib/excel')
      const blob = await buildSetupFile(def, rows, c)
      const name = def.sheet.replace(/\s+/g, '_')
      downloadBlob(kind === 'data' ? `${name}_Data_${fmtDate(now())}.xlsx` : `${name}_Template.xlsx`, blob)
      toast.success(kind === 'data' ? `${def.title}: data downloaded (${rows.length} row${rows.length === 1 ? '' : 's'}).` : `${def.title}: template downloaded. Fill it in and click Upload Excel.`)
    } catch {
      toast.error('The Excel file could not be created. Check the connection and try again.')
    } finally {
      setBusy(null)
    }
  }

  const upload = async (file: File) => {
    setBusy('upload')
    try {
      const { readSetupFile } = await import('../../lib/excel')
      const found = pickRows(def, await readSetupFile(file))
      if ('error' in found) setOutcome({ file: file.name, problem: found.error })
      else setOutcome({ file: file.name, result: def.parse(found.rows, context()), ignored: found.ignored })
    } catch (e) {
      setOutcome({ file: file.name, problem: e instanceof Error ? e.message : 'This file could not be read.' })
    } finally {
      setBusy(null)
    }
  }

  const link = 'wp-link inline-flex items-center gap-1.5 text-[0.9375rem] disabled:opacity-50'
  return (
    <>
      <button type="button" className={link} disabled={!!busy} onClick={() => download('data')}>
        <Download size={16} /> {busy === 'data' ? 'Preparing…' : 'Download Data'}
      </button>
      <button type="button" className={link} disabled={!!busy} onClick={() => download('template')}>
        <FileSpreadsheet size={16} /> {busy === 'template' ? 'Preparing…' : 'Download Template'}
      </button>
      <button type="button" className={link} disabled={!!busy} onClick={() => input.current?.click()}>
        <Upload size={16} /> {busy === 'upload' ? 'Checking…' : 'Upload Excel'}
      </button>
      <input
        ref={input}
        type="file"
        accept=".xlsx"
        className="hidden"
        aria-label={`Upload ${def.title} Excel file`}
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = '' // the same file can be chosen again after fixing it
          if (file) upload(file)
        }}
      />
      {outcome && <UploadPreview def={def} outcome={outcome} onClose={() => setOutcome(null)} onAgain={() => input.current?.click()} />}
    </>
  )
}

function UploadPreview({ def, outcome, onClose, onAgain }: { def: SheetDef; outcome: Outcome; onClose: () => void; onAgain: () => void }) {
  const updateMasters = useStore((s) => s.updateMasters)
  const updateSettings = useStore((s) => s.updateSettings)
  const result = outcome.problem === undefined ? outcome.result : null
  const count = (c: UploadChange['change']) => result?.changes.filter((x) => x.change === c).length ?? 0
  const added = count('new')
  const updated = count('updated')
  const errors = result?.errors ?? []
  const ok = !!result && !errors.length && added + updated > 0
  const listed = (result?.changes ?? []).filter((x) => x.change !== 'unchanged')

  const confirm = () => {
    if (!result || !ok) return
    updateMasters(() => result.masters)
    updateSettings(result.settings)
    onClose()
    showSuccess({
      title: def.title,
      message: 'Excel data uploaded successfully',
      detail: (
        <>
          <strong className="text-ink">{[added && `${added} added`, updated && `${updated} updated`].filter(Boolean).join(', ')}</strong> from {outcome.file}
          {count('unchanged') > 0 && `, ${count('unchanged')} already up to date`}.
        </>
      ),
    })
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={`Upload Excel: ${def.title}`}
      icon={<FileSpreadsheet size={22} />}
      size="xl"
      mobileFull
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>
            {ok ? 'Cancel' : 'Close'}
          </Button>
          {ok ? (
            <Button size="sm" onClick={confirm}>
              Confirm Upload
            </Button>
          ) : (
            <Button size="sm" icon={<Upload size={16} />} onClick={onAgain}>
              Choose Another File
            </Button>
          )}
        </>
      }
    >
      <p className="break-words text-[0.9375rem] text-ink">
        File: <strong>{outcome.file}</strong>
      </p>

      {!result ? (
        <Note tone="error">{outcome.problem}</Note>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(
              [
                ['New', added, 'text-[#2E7D32]'],
                ['Updated', updated, 'text-[#1565C0]'],
                ['No change', count('unchanged'), 'text-[#555]'],
                ['Errors', errors.length, errors.length ? 'text-[#C62828]' : 'text-[#555]'],
              ] as const
            ).map(([label, n, color]) => (
              <div key={label} className="rounded-xl border border-line px-4 py-3">
                <div className="text-[0.8125rem] text-muted">{label}</div>
                <div className={`text-[1.5rem] font-semibold ${color}`}>{n}</div>
              </div>
            ))}
          </div>

          {errors.length > 0 ? (
            <>
              <Note tone="error">Nothing has been saved. Correct the rows below in Excel, save the file and upload it again.</Note>
              <PreviewTable head={['Row', 'Column', 'Problem']} rows={errors.map((e) => [e.row || 'File', e.column ?? '-', e.message])} />
            </>
          ) : listed.length === 0 ? (
            <Note tone="info">Everything in this file is already in Setup, so there is nothing to update.</Note>
          ) : (
            <>
              {result.warnings.length > 0 && (
                <Note tone="warning">
                  <span className="font-semibold">Please check before you confirm:</span>
                  <ul className="mt-1 list-disc space-y-0.5 pl-5">
                    {result.warnings.map((w) => (
                      <li key={w}>{w}</li>
                    ))}
                  </ul>
                </Note>
              )}
              <PreviewTable
                head={['Row', 'Record', 'Result', 'What changes']}
                rows={listed.map((x) => [
                  x.row,
                  <span className="font-semibold">{x.name}</span>,
                  <span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-[0.75rem] font-semibold ${CHANGE_STYLE[x.change][1]}`}>{CHANGE_STYLE[x.change][0]}</span>,
                  x.details.length ? x.details.map((d) => <div key={d}>{d}</div>) : `New ${def.noun}`,
                ])}
              />
              <p className="mt-3 text-[0.8125rem] text-muted">Nothing is saved until you click Confirm Upload. Records that are not in the file stay as they are.</p>
            </>
          )}
          {outcome.problem === undefined && outcome.ignored.length > 0 && <p className="mt-2 text-[0.8125rem] text-muted">Columns not used by this section: {outcome.ignored.join(', ')}.</p>}
        </>
      )}
    </Modal>
  )
}

const TONES = {
  error: 'border-[#f2b8b5] bg-[#FDECEA] text-[#8C1D18]',
  warning: 'border-[#f3d18a] bg-[#FFF8E6] text-[#6b4d00]',
  info: 'border-[#BBDEFB] bg-[#F3F9FF] text-ink',
}

function Note({ tone, children }: { tone: keyof typeof TONES; children: React.ReactNode }) {
  const Icon = tone === 'warning' ? TriangleAlert : CircleAlert
  return (
    <div role={tone === 'error' ? 'alert' : undefined} className={`mt-4 flex gap-2.5 rounded-lg border px-4 py-3 text-[0.875rem] ${TONES[tone]}`}>
      <Icon size={17} className="mt-0.5 shrink-0" />
      <div className="min-w-0">{children}</div>
    </div>
  )
}

function PreviewTable({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  return (
    <div className="wp-scroll mt-4 max-h-[22rem] overflow-auto rounded-xl border border-line">
      <table className="w-full border-collapse text-left text-[0.875rem]">
        <thead className="sticky top-0 bg-lavender">
          <tr>
            {head.map((h) => (
              <th key={h} className="whitespace-nowrap px-4 py-2.5 font-bold text-ink">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, MAX_LISTED).map((r, i) => (
            <tr key={i} className="border-t border-line align-top">
              {r.map((cell, j) => (
                <td key={j} className={`px-4 py-2.5 ${j === r.length - 1 ? 'min-w-[15rem]' : ''}`}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > MAX_LISTED && (
        <p className="border-t border-line px-4 py-2.5 text-[0.8125rem] text-muted">
          Showing the first {MAX_LISTED} of {rows.length}.
        </p>
      )}
    </div>
  )
}
