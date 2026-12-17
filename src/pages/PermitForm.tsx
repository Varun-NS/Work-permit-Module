import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { Lock, MessageSquareWarning, QrCode, ScanQrCode } from 'lucide-react'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Breadcrumb, EmptyState } from '../components/ui/misc'
import { Field, Input, RadioGroup, Select, Textarea } from '../components/ui/Field'
import { FileInput } from '../components/ui/FileInput'
import { DateTimeInput } from '../components/ui/DateTimeInput'
import { SuccessModal } from '../components/ui/ConfirmModal'
import { toast } from '../components/ui/Toast'
import { useMe, useStore, type Recipient } from '../store/useStore'
import { useLookups } from '../store/lookups'
import { draftFromPermit, emptyDraft, validateDraft, type DraftErrors, type PermitDraft } from '../store/permitDraft'
import { PROFILE_BY_ID } from '../data/profiles'
import { deleteFile } from '../lib/files'
import { fmtDuration } from '../lib/time'
import { now } from '../lib/clock'
import { workHoursLabel, workHoursOn } from '../store/workHours'
import { applyQrTag, qrTag, type QrTag } from '../data/qrTags'
import { QrScanModal } from '../components/permit/QrScan'

/** One form section: label in the left column, fields in a two-column grid on the right. */
function Section({ title, children, note }: { title: string; children: ReactNode; note?: ReactNode }) {
  return (
    <div className="grid gap-6 border-b border-line px-6 py-8 last:border-b-0 lg:grid-cols-[minmax(220px,1fr)_2fr]">
      <div>
        <h3 className="text-[1.0625rem] font-semibold text-ink">{title}</h3>
        {note && <p className="mt-2 max-w-[21.25rem] text-[0.8125rem] text-muted">{note}</p>}
      </div>
      <div className="grid gap-x-11 gap-y-6 sm:grid-cols-2">{children}</div>
    </div>
  )
}

const Full = ({ children }: { children: ReactNode }) => <div className="sm:col-span-2">{children}</div>

export default function PermitForm() {
  const { id } = useParams()
  const navigate = useNavigate()
  const me = useMe()
  const setProfile = useStore((s) => s.setProfile)
  const masters = useStore((s) => s.masters)
  const settings = useStore((s) => s.settings)
  const workHours = workHoursOn(settings) ? settings.workHours : null
  const existing = useStore((s) => (id ? s.permits.find((p) => p.id === id) : undefined))
  const createPermit = useStore((s) => s.createPermit)
  const editPermit = useStore((s) => s.editPermit)
  const L = useLookups()
  const editing = !!id

  const [params] = useSearchParams()
  // Scan QR (demo): /work-permits/new?qr=CODE fills Equipment, Work Location and Vendor
  const [qr, setQr] = useState<{ code: string; tag?: QrTag; filled: string[]; warnings: string[] } | null>(() => {
    const code = !id ? params.get('qr') : null
    if (!code) return null
    const tag = qrTag(code)
    return tag ? { code, tag, ...applyQrTag(emptyDraft(), tag, masters) } : { code, filled: [], warnings: ['This QR code is not recognised. Fill in the details manually.'] }
  })
  const [scanning, setScanning] = useState(false)
  const [d, setD] = useState<PermitDraft>(() => (existing ? draftFromPermit(existing) : qr?.tag ? applyQrTag(emptyDraft(), qr.tag, masters).draft : emptyDraft()))
  const [errors, setErrors] = useState<DraftErrors>({})
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)
  const [created, setCreated] = useState<{ id: string; reference: string; recipients: Recipient[] } | null>(null)
  const newFiles = useRef<string[]>([])

  // Space cascade (building -> floor -> location)
  const initialLoc = existing ? L.location(existing.locationId) : undefined
  const [building, setBuilding] = useState(initialLoc?.building ?? '')
  const [floor, setFloor] = useState(initialLoc?.floor ?? '')

  const set = <K extends keyof PermitDraft>(k: K, v: PermitDraft[K]) => setD((x) => ({ ...x, [k]: v }))

  // live re-validation after the first submit attempt
  useEffect(() => {
    if (submitted) setErrors(validateDraft(d, masters, settings, now(), editing))
  }, [d, submitted, masters, settings, editing])

  const permitType = L.permitType(d.permitTypeId)
  const mapping = masters.mappings.find((m) => m.permitTypeId === d.permitTypeId && m.active)
  const checklistName = (cid?: string) => masters.checklists.find((c) => c.id === cid)?.name ?? ''
  // Inactive locations / equipment are hidden for new choices but kept if already selected (editing).
  const usableLocations = useMemo(() => masters.locations.filter((l) => l.active !== false || l.id === d.locationId), [masters.locations, d.locationId])
  const buildings = useMemo(() => [...new Set(usableLocations.map((l) => l.building))], [usableLocations])
  const floors = useMemo(() => [...new Set(usableLocations.filter((l) => l.building === building).map((l) => l.floor))], [usableLocations, building])
  const spaces = usableLocations.filter((l) => l.building === building && l.floor === floor)
  const usableAssets = masters.assets.filter((a) => a.active !== false || a.id === d.assetId)
  const directory = masters.employees.filter((e) => e.active && e.profileId !== me.id)
  const active = <T extends { active: boolean; id: string; name: string }>(list: T[], keep?: string) =>
    list.filter((x) => x.active || x.id === keep).map((x) => ({ value: x.id, label: x.name }))

  // ---- access ----
  if (editing && !existing)
    return (
      <Card>
        <EmptyState title="Permit not found">It may have been removed by a demo data reset.</EmptyState>
      </Card>
    )
  const blocked = editing
    ? existing!.status !== 'Requested'
      ? `This permit is ${existing!.status}; it can only be edited while Requested.`
      : existing!.requesterId !== me.id
        ? `Only the requester, ${PROFILE_BY_ID[existing!.requesterId].name}, can edit this permit.`
        : null
    : !me.canCreate
      ? `${me.name} (${me.shortRole}) cannot create work permits. In this demo, permits are raised by the FM Supervisor.`
      : null
  if (blocked)
    return (
      <div>
        <Breadcrumb items={[{ label: 'Work Permit', to: '/work-permits' }, { label: editing ? 'Edit' : 'Create Work Permit' }]} />
        <Card>
          <EmptyState icon={<Lock size={36} />} title="Not available for this profile">
            {blocked}
            <div className="mt-5 flex justify-center gap-3">
              <Button variant="secondary" size="sm" onClick={() => navigate(editing ? `/work-permits/${id}` : '/work-permits')}>
                Back
              </Button>
              {!editing && (
                <Button size="sm" onClick={() => setProfile('ravi')}>
                  Switch to Ravi Kumar
                </Button>
              )}
            </div>
          </EmptyState>
        </Card>
      </div>
    )

  const sentBackLog = editing && existing!.sentBack ? [...existing!.statusLog].reverse().find((l) => l.action === 'Sent back to requester') : undefined

  // ---- handlers ----
  const onAssetType = (v: 'Equipment' | 'Space') => {
    setD((x) => ({ ...x, assetType: v, assetId: '', locationId: '' }))
    setBuilding('')
    setFloor('')
  }
  const onAsset = (assetId: string) => setD((x) => ({ ...x, assetId, locationId: L.asset(assetId)?.locationId ?? '' }))
  const onScanned = (tag: QrTag) => {
    const res = applyQrTag(d, tag, masters)
    setD(res.draft)
    setBuilding('')
    setFloor('')
    setQr({ code: tag.code, tag, filled: res.filled, warnings: res.warnings })
    setScanning(false)
  }
  const fromQr = (field: 'asset' | 'vendor') =>
    qr?.tag && (field === 'asset' ? d.assetType === 'Equipment' && d.assetId === qr.tag.assetId : d.vendorId === qr.tag.vendorId) ? `Filled from QR ${qr.code}` : undefined
  const onVendor = (vendorId: string) => {
    const v = L.vendor(vendorId)
    setD((x) => ({ ...x, vendorId, vendorContact: v?.contactPerson ?? '', vendorMobile: v?.mobile ?? '' }))
  }

  const submit = () => {
    if (saving || created) return // e.g. Enter pressed again while the success pop-up is open
    setSubmitted(true)
    const errs = validateDraft(d, masters, settings, now(), editing)
    setErrors(errs)
    const n = Object.keys(errs).length
    if (n) {
      toast.error(`Please correct ${n} field${n === 1 ? '' : 's'} before submitting.`)
      requestAnimationFrame(() => document.querySelector('.wp-invalid')?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
      return
    }
    setSaving(true)
    if (editing) {
      const res = editPermit(existing!.id, d)
      setSaving(false)
      if (!res.ok) {
        if (res.errors) setErrors(res.errors)
        toast.error(res.error ?? 'Please correct the highlighted fields.')
        return
      }
      newFiles.current = []
      toast.success(`${res.permit.reference} ${existing!.sentBack ? 'updated and resubmitted' : 'updated'}`)
      if (res.recipients.length) toast.mail(`Email sent to ${res.recipients.map((r) => `${r.name} (${r.role})`).join(' and ')}`)
      navigate(`/work-permits/${existing!.id}`)
      return
    }
    const res = createPermit(d)
    setSaving(false)
    if (!res.ok) {
      setErrors(res.errors)
      toast.error('Please correct the highlighted fields.')
      return
    }
    newFiles.current = []
    if (res.recipients.length) toast.mail(`Email sent to ${res.recipients.map((r) => `${r.name} (${r.role})`).join(' and ')}`)
    setCreated({ id: res.permit.id, reference: res.permit.reference, recipients: res.recipients })
  }

  const cancel = () => {
    newFiles.current.forEach((fid) => deleteFile(fid))
    navigate(editing ? `/work-permits/${id}` : '/work-permits')
  }

  const duration = d.plannedStart && d.plannedEnd && d.plannedEnd > d.plannedStart ? fmtDuration(d.plannedEnd - d.plannedStart) : ''
  const workLocation = d.locationId ? L.workLocation(d.locationId) : ''
  const err = (k: keyof PermitDraft) => errors[k]

  return (
    <div>
      <Breadcrumb
        items={
          editing
            ? [{ label: 'Work Permit', to: '/work-permits' }, { label: existing!.reference, to: `/work-permits/${id}` }, { label: 'Edit' }]
            : [{ label: 'Work Permit', to: '/work-permits' }, { label: 'Create Work Permit' }]
        }
      />
      <h1 className="mb-6 text-title text-ink">{editing ? `Edit ${existing!.reference}` : 'Create'}</h1>

      {sentBackLog && (
        <div className="mb-6 flex gap-3 rounded-xl border border-[#f3d18a] bg-[#FFF8E6] px-5 py-4 text-[0.9375rem] text-[#6b4d00]">
          <MessageSquareWarning className="mt-0.5 shrink-0" size={20} />
          <div>
            <strong>Sent back by {sentBackLog.byName}:</strong> {sentBackLog.comment}
            <div className="mt-1 text-[0.8125rem]">Make the changes and click Resubmit. The permit returns to the approver.</div>
          </div>
        </div>
      )}

      {qr && (
        <div
          role="status"
          className={`mb-6 flex gap-3 rounded-xl border px-5 py-4 text-[0.9375rem] ${qr.tag ? 'border-[#b9e3c3] bg-[#EEF8F0] text-[#1B5E20]' : 'border-[#f3d18a] bg-[#FFF8E6] text-[#6b4d00]'}`}
        >
          <QrCode className="mt-0.5 shrink-0" size={20} />
          <div>
            {qr.tag ? (
              <>
                <strong>Filled from QR {qr.code}:</strong> {qr.filled.join(', ')}. Enter the vendor contact person and mobile, and the remaining details.
              </>
            ) : (
              <strong>QR {qr.code}</strong>
            )}
            {qr.warnings.map((w) => (
              <div key={w} className="mt-1 text-[0.8125rem] text-[#9a4a00]">
                {w}
              </div>
            ))}
          </div>
        </div>
      )}

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-6 py-6">
          <h2 className="text-[1.25rem] text-ink">Add Work Permit Details</h2>
          {!editing && settings.features.qrCreate && (
            <Button type="button" variant="secondary" size="sm" icon={<ScanQrCode size={16} />} onClick={() => setScanning(true)}>
              {qr?.tag ? 'Scan another QR' : 'Scan equipment QR'}
            </Button>
          )}
        </div>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            submit()
          }}
        >
          <Section title="User Details">
            <Field label="Requestee" required>
              <Select
                value={d.requestee}
                placeholder={false}
                onChange={(e) => set('requestee', e.target.value as PermitDraft['requestee'])}
                options={[
                  { value: 'Self', label: 'Self' },
                  { value: 'Other', label: 'Other' },
                ]}
              />
            </Field>
            <Field label="Employee Name" required error={err('requesteeName')}>
              {d.requestee === 'Self' ? (
                <Input value={me.name} readOnly />
              ) : (
                <>
                  <Input
                    list="dl-employees"
                    autoComplete="off"
                    value={d.requesteeName}
                    onChange={(e) => {
                      const name = e.target.value
                      const emp = directory.find((x) => x.name.toLowerCase() === name.trim().toLowerCase())
                      // Picking someone from the employee directory fills their contact details.
                      setD((x) => (emp ? { ...x, requesteeName: emp.name, requesteeEmail: emp.email, requesteeMobile: emp.mobile } : { ...x, requesteeName: name }))
                    }}
                    placeholder="Type or pick from the employee list"
                    invalid={!!err('requesteeName')}
                  />
                  <datalist id="dl-employees">
                    {directory.map((x) => (
                      <option key={x.id} value={x.name}>
                        {x.designation} · {x.employeeId}
                      </option>
                    ))}
                  </datalist>
                </>
              )}
            </Field>
            {d.requestee === 'Self' ? (
              <>
                <Field label="Email ID">
                  <Input value={me.email} readOnly />
                </Field>
                <Field label="Mobile No">
                  <Input value={me.mobile} readOnly />
                </Field>
              </>
            ) : (
              <>
                <Field label="Email ID" error={err('requesteeEmail')}>
                  <Input
                    type="email"
                    inputMode="email"
                    autoComplete="off"
                    maxLength={80}
                    value={d.requesteeEmail}
                    onChange={(e) => set('requesteeEmail', e.target.value)}
                    placeholder="name@company.com"
                    invalid={!!err('requesteeEmail')}
                  />
                </Field>
                <Field label="Mobile No" required error={err('requesteeMobile')}>
                  <Input
                    inputMode="numeric"
                    maxLength={10}
                    value={d.requesteeMobile}
                    onChange={(e) => set('requesteeMobile', e.target.value.replace(/\D/g, ''))}
                    placeholder="10-digit mobile number"
                    invalid={!!err('requesteeMobile')}
                  />
                </Field>
              </>
            )}
          </Section>

          <Section title="Asset Details">
            <Full>
              <Field label="Type" required group>
                <RadioGroup
                  name="assetType"
                  value={d.assetType}
                  onChange={onAssetType}
                  options={[
                    { value: 'Equipment', label: 'Equipment' },
                    { value: 'Space', label: 'Space' },
                  ]}
                />
              </Field>
            </Full>
            {d.assetType === 'Equipment' ? (
              <Field label="Equipment" required error={err('assetId')} hint={!err('assetId') ? fromQr('asset') : undefined}>
                <Select value={d.assetId} onChange={(e) => onAsset(e.target.value)} options={usableAssets.map((a) => ({ value: a.id, label: `${a.name} (${a.category})` }))} invalid={!!err('assetId')} />
              </Field>
            ) : (
              <>
                <Field label="Building" required>
                  <Select
                    value={building}
                    onChange={(e) => {
                      setBuilding(e.target.value)
                      setFloor('')
                      set('locationId', '')
                    }}
                    options={buildings.map((b) => ({ value: b, label: b }))}
                    invalid={!!err('locationId') && !building}
                  />
                </Field>
                <Field label="Floor" required>
                  <Select
                    value={floor}
                    disabled={!building}
                    onChange={(e) => {
                      setFloor(e.target.value)
                      set('locationId', '')
                    }}
                    options={floors.map((f) => ({ value: f, label: f }))}
                    invalid={!!err('locationId') && !!building && !floor}
                  />
                </Field>
                <Field label="Location" required error={err('locationId')}>
                  <Select value={d.locationId} disabled={!floor} onChange={(e) => set('locationId', e.target.value)} options={spaces.map((l) => ({ value: l.id, label: l.location }))} invalid={!!err('locationId')} />
                </Field>
              </>
            )}
            <Field label="Work Location">
              <Input value={workLocation} readOnly placeholder="Filled automatically" />
            </Field>
          </Section>

          <Section title="Permit Details">
            <Field label="Type of Request" required error={err('typeOfRequest')}>
              <Select
                value={d.typeOfRequest}
                onChange={(e) => set('typeOfRequest', e.target.value as PermitDraft['typeOfRequest'])}
                options={[
                  { value: 'Normal', label: 'Normal' },
                  { value: 'Emergency', label: 'Emergency' },
                ]}
                invalid={!!err('typeOfRequest')}
              />
            </Field>
            <Field label="Type of Work" required error={err('typeOfWorkId')}>
              <Select value={d.typeOfWorkId} onChange={(e) => set('typeOfWorkId', e.target.value)} options={active(masters.typesOfWork, d.typeOfWorkId)} invalid={!!err('typeOfWorkId')} />
            </Field>
            <Field
              label="Nature of Work"
              required
              error={err('permitTypeId')}
              hint={permitType ? `Max ${permitType.maxDurationHours} h per permit${permitType.fireWatchRequired ? ' · fire watch required at closure' : ''}` : undefined}
            >
              <Select value={d.permitTypeId} onChange={(e) => set('permitTypeId', e.target.value)} options={active(masters.permitTypes, d.permitTypeId)} invalid={!!err('permitTypeId')} />
            </Field>
            <div className="hidden sm:block" />
            <Field
              label="Planned Start Time"
              required
              group
              error={err('plannedStart')}
              hint={workHours && !err('plannedStart') ? `Site work hours ${workHoursLabel(workHours)}; start and end on the same day` : undefined}
            >
              <DateTimeInput
                label="Planned Start Time"
                value={d.plannedStart}
                timeRange={workHours}
                minDate={editing ? undefined : now()}
                onChange={(ts) => set('plannedStart', ts)}
                invalid={!!err('plannedStart')}
              />
            </Field>
            <Field label="Planned End Time" required group error={err('plannedEnd')} hint={duration ? `Duration ${duration}` : undefined}>
              <DateTimeInput
                label="Planned End Time"
                value={d.plannedEnd}
                timeRange={workHours}
                maxDate={workHours ? d.plannedStart : undefined}
                minDate={d.plannedStart ?? (editing ? undefined : now())}
                onChange={(ts) => set('plannedEnd', ts)}
                invalid={!!err('plannedEnd')}
              />
            </Field>
            <Full>
              <Field label="Title" required error={err('title')} hint={!err('title') ? `Short name of the work, shown in lists and emails (${d.title.trim().length}/80)` : undefined}>
                <Input value={d.title} maxLength={80} onChange={(e) => set('title', e.target.value)} placeholder="e.g. Chiller 1 header pipe flange welding" invalid={!!err('title')} />
              </Field>
            </Full>
            <Full>
              <Field label="Description" required error={err('description')}>
                <Textarea
                  value={d.description}
                  rows={4}
                  maxLength={1000}
                  onChange={(e) => set('description', e.target.value)}
                  placeholder="Describe the work: scope, method, equipment to be used and anything the team should know"
                  invalid={!!err('description')}
                />
              </Field>
            </Full>
            <Field label="Readiness Checklist">
              <Input value={permitType ? checklistName(permitType.readinessChecklistId) : ''} readOnly placeholder="From Nature of Work" />
            </Field>
            <Field label="Work Checklist">
              <Input value={permitType ? checklistName(permitType.workChecklistId) : ''} readOnly placeholder="From Nature of Work" />
            </Field>
            {settings.showPoReference && (
              <Field label="PO Reference">
                <Input value={d.poReference} maxLength={40} onChange={(e) => set('poReference', e.target.value)} placeholder="e.g. PO/FM/2026/0412" />
              </Field>
            )}
          </Section>

          <Section title="Approval Details" note="Taken from Approval Mapping for the selected Nature of Work. Shown for information only.">
            {(['approver', 'issuer', 'validator', 'reviewer'] as const).map((slot) => (
              <Field key={slot} label={slot[0].toUpperCase() + slot.slice(1)}>
                <Input value={mapping ? `${PROFILE_BY_ID[mapping[slot]].name} (${PROFILE_BY_ID[mapping[slot]].shortRole})` : ''} readOnly placeholder="Select Nature of Work" />
              </Field>
            ))}
          </Section>

          <Section title="Vendor Details">
            <Field label="Vendor" required error={err('vendorId')} hint={!err('vendorId') ? fromQr('vendor') : undefined}>
              <Select value={d.vendorId} onChange={(e) => onVendor(e.target.value)} options={active(masters.vendors, d.vendorId)} invalid={!!err('vendorId')} />
            </Field>
            <Field label="Contact Person" required error={err('vendorContact')}>
              <Input value={d.vendorContact} placeholder="Name of the vendor's person on site" onChange={(e) => set('vendorContact', e.target.value)} invalid={!!err('vendorContact')} />
            </Field>
            <Field label="Contact Mobile" required error={err('vendorMobile')}>
              <Input inputMode="numeric" maxLength={10} value={d.vendorMobile} placeholder="10-digit mobile number" onChange={(e) => set('vendorMobile', e.target.value.replace(/\D/g, ''))} invalid={!!err('vendorMobile')} />
            </Field>
            <Field label="No. of Workers" error={err('workers')}>
              <Input inputMode="numeric" maxLength={3} value={d.workers} onChange={(e) => set('workers', e.target.value.replace(/\D/g, ''))} invalid={!!err('workers')} />
            </Field>
          </Section>

          {settings.showEhsInfo && (
            <Section title="EHS Details">
              <Full>
                <Field label="Hazards and Precautions">
                  <Textarea value={d.hazards} maxLength={500} onChange={(e) => set('hazards', e.target.value)} placeholder="Hazards at the work location and the controls in place" />
                </Field>
              </Full>
            </Section>
          )}

          <Section title="Document">
            <Full>
              <Field label="Document" group>
                <FileInput value={d.attachments} onChange={(v) => set('attachments', v)} onStored={(ids) => newFiles.current.push(...ids)} />
              </Field>
            </Full>
          </Section>

          <div className="flex flex-wrap justify-end gap-3 px-6 py-6">
            <Button variant="secondary" onClick={cancel} className="min-w-[8.125rem]">
              Cancel
            </Button>
            <Button type="submit" disabled={saving} className="min-w-[8.75rem]">
              {editing ? (existing!.sentBack ? 'Resubmit' : 'Update') : 'Submit'}
            </Button>
          </div>
        </form>
      </Card>

      <SuccessModal
        open={!!created}
        message="Work Permit created successfully"
        detail={
          created && (
            <>
              Reference <strong className="text-ink">{created.reference}</strong>
              {created.recipients[0] && (
                <>
                  <br />
                  Sent to {created.recipients[0].name} ({created.recipients[0].role}) for approval.
                </>
              )}
            </>
          )
        }
        onOk={() => created && navigate(`/work-permits/${created.id}`)}
      />
      {scanning && <QrScanModal startWith="scanning" onResult={onScanned} onClose={() => setScanning(false)} />}
    </div>
  )
}
