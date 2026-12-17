import { useState } from 'react'
import { ShieldCheck, UserCog, UserPlus } from 'lucide-react'
import type { AccessLevel, Employee } from '../../types'
import { Field, Input } from '../../components/ui/Field'
import { Toggle, Tooltip } from '../../components/ui/misc'
import { toast } from '../../components/ui/Toast'
import { showSuccess } from '../../components/ui/SuccessDialog'
import { useStore } from '../../store/useStore'
import { adminLockoutError, validateEmployee, type EmployeeDraft } from '../../store/setupRules'
import { uid } from '../../lib/ids'
import { AddButton, DetailModal, EditLink, FormModal, HelpNote, SetupBar, StatusField, SummaryCard, ViewDetailLink, sNoColumn, useScoped, type SiteScope } from './common'

export function AccessBadge({ access }: { access: AccessLevel }) {
  return access === 'admin' ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#EDE7F6] px-2.5 py-0.5 text-[0.8125rem] font-semibold text-[#5E35B1]">
      <ShieldCheck size={13} /> Admin
    </span>
  ) : (
    <span className="rounded-full bg-page px-2.5 py-0.5 text-[0.8125rem] text-[#555]">Normal</span>
  )
}

const ACCESS_CHOICES: { value: AccessLevel; title: string; text: string }[] = [
  { value: 'normal', title: 'Normal access', text: 'Works with permits: raise (if allowed), approve, issue, validate, review. Cannot open Setup.' },
  { value: 'admin', title: 'Admin access', text: 'Everything a normal user can do, plus Setup: employees, lists, checklists, approval mapping and rules.' },
]

function EmployeeModal({ editing, onClose }: { editing?: Employee; onClose: () => void }) {
  const masters = useStore((s) => s.masters)
  const profileId = useStore((s) => s.profileId)
  const updateMasters = useStore((s) => s.updateMasters)
  const [d, setD] = useState<EmployeeDraft>(
    editing
      ? { employeeId: editing.employeeId, name: editing.name, designation: editing.designation, email: editing.email, mobile: editing.mobile, access: editing.access, active: editing.active }
      : { employeeId: '', name: '', designation: '', email: '', mobile: '', access: 'normal', active: true },
  )
  const [tried, setTried] = useState(false)
  const locked = !!editing?.profileId // demo profile: identity fixed, access editable
  const errors = validateEmployee(d, masters, editing?.id)
  const err = (k: keyof EmployeeDraft) => (tried ? errors[k] : undefined)
  const nextList = editing ? masters.employees.map((x) => (x.id === editing.id ? { ...x, ...d } : x)) : [...masters.employees, { id: 'new', ...d }]
  const lockout = adminLockoutError(nextList)
  const removingOwnAdmin = editing?.profileId === profileId && editing.access === 'admin' && (d.access !== 'admin' || !d.active)

  const save = () => {
    setTried(true)
    if (Object.keys(errors).length || lockout) return
    const clean = { ...d, name: d.name.trim(), employeeId: d.employeeId.trim().toUpperCase(), designation: d.designation.trim(), email: d.email.trim().toLowerCase(), mobile: d.mobile.trim() }
    if (editing) updateMasters((m) => ({ ...m, employees: m.employees.map((x) => (x.id === editing.id ? { ...x, ...clean } : x)) }))
    else updateMasters((m) => ({ ...m, employees: [...m.employees, { id: uid('emp_'), ...clean }] }))
    onClose()
    showSuccess({
      title: 'Employees & Access',
      message: editing ? 'Employee updated successfully' : 'Employee added successfully',
      detail: (
        <>
          <strong className="text-ink">{clean.name}</strong> ({clean.employeeId}) · {clean.designation} · {clean.access === 'admin' ? 'Admin access' : 'Normal access'}
          {removingOwnAdmin && (
            <>
              <br />
              You no longer have Admin access, so Setup is now closed for you.
            </>
          )}
        </>
      ),
    })
  }

  return (
    <FormModal
      title={editing ? 'Edit Employee' : 'Add Employee'}
      icon={editing ? <UserCog size={22} /> : <UserPlus size={22} />}
      editing={!!editing}
      tried={tried}
      errorCount={Object.keys(errors).length}
      blockMessage={tried && lockout ? lockout : undefined}
      onSave={save}
      onClose={onClose}
    >
      {locked && (
        <p className="mb-4 rounded-lg bg-page px-4 py-2.5 text-[0.8125rem] text-muted">
          This person is one of the demo profiles, so their name and contact details are fixed. You can still change their access.
        </p>
      )}
      <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
        <Field label="Full Name" required error={err('name')}>
          <Input autoFocus={!locked} readOnly={locked} value={d.name} maxLength={60} placeholder="e.g. Anita Desai" onChange={(e) => setD({ ...d, name: e.target.value })} invalid={!!err('name')} />
        </Field>
        <Field label="Employee ID" required error={err('employeeId')}>
          <Input readOnly={locked} value={d.employeeId} maxLength={20} placeholder="e.g. S00410200" onChange={(e) => setD({ ...d, employeeId: e.target.value })} invalid={!!err('employeeId')} />
        </Field>
        <Field label="Designation" required error={err('designation')}>
          <Input readOnly={locked} value={d.designation} maxLength={50} placeholder="e.g. Facility Executive" onChange={(e) => setD({ ...d, designation: e.target.value })} invalid={!!err('designation')} />
        </Field>
        <Field label="Email ID" required error={err('email')}>
          <Input readOnly={locked} type="email" value={d.email} maxLength={80} placeholder="name@company.com" onChange={(e) => setD({ ...d, email: e.target.value })} invalid={!!err('email')} />
        </Field>
        <Field label="Mobile No" required error={err('mobile')}>
          <Input readOnly={locked} inputMode="numeric" maxLength={10} value={d.mobile} placeholder="10-digit mobile number" onChange={(e) => setD({ ...d, mobile: e.target.value.replace(/\D/g, '') })} invalid={!!err('mobile')} />
        </Field>
        {locked ? (
          <Field label="Status" group>
            <div className="flex min-h-[2.875rem] items-center text-[0.875rem] text-muted">Active (demo profiles are always active)</div>
          </Field>
        ) : (
          <StatusField active={d.active} onChange={(v) => setD({ ...d, active: v })} onText="Active: can be picked in forms" offText="Inactive: left the site; kept for history" />
        )}
      </div>

      <div className="mt-6">
        <div className="mb-2 text-[1.0625rem] text-ink">
          Access <span className="ml-1 text-[#E53935]">*</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Access">
          {ACCESS_CHOICES.map((c) => (
            <button
              key={c.value}
              type="button"
              role="radio"
              aria-checked={d.access === c.value}
              onClick={() => setD({ ...d, access: c.value })}
              className={`rounded-xl border-2 p-4 text-left transition ${d.access === c.value ? 'border-navy bg-lavender' : 'border-line bg-white hover:border-input'}`}
            >
              <span className="flex items-center gap-2 text-[0.9375rem] font-semibold text-ink">
                <span className={`flex h-4 w-4 items-center justify-center rounded-full border-2 ${d.access === c.value ? 'border-navy' : 'border-[#b5b6cf]'}`}>
                  {d.access === c.value && <span className="h-2 w-2 rounded-full bg-navy" />}
                </span>
                {c.title}
              </span>
              <span className="mt-1.5 block text-[0.8125rem] leading-snug text-muted">{c.text}</span>
            </button>
          ))}
        </div>
        {removingOwnAdmin && !lockout && (
          <p className="mt-3 text-[0.8125rem] font-semibold text-[#B45309]">You are removing your own Admin access. After saving you will no longer be able to open Setup.</p>
        )}
        {!locked && d.access === 'admin' && (
          <p className="mt-3 text-[0.8125rem] text-muted">Note: in this demo you can only switch between the four demo profiles, so this person cannot sign in here.</p>
        )}
      </div>
    </FormModal>
  )
}

export function EmployeesTab({ scope, onScope }: { scope: SiteScope; onScope: (s: SiteScope) => void }) {
  const masters = useStore((s) => s.masters)
  const updateMasters = useStore((s) => s.updateMasters)
  const [modal, setModal] = useState<{ edit?: Employee } | null>(null)
  const [view, setView] = useState<Employee | null>(null)
  const rows = useScoped(
    [...masters.employees].sort((a, b) => Number(!!b.profileId) - Number(!!a.profileId) || a.name.localeCompare(b.name)),
    scope,
  )
  const admins = masters.employees.filter((e) => e.active && e.access === 'admin').length

  return (
    <>
      <HelpNote examples={['Add a new technician', 'Give the HSE Officer Admin access', 'Mark someone inactive when they leave']}>
        The list of people on this site. <strong>Admin access</strong> lets a person open Setup and change lists, checklists, approval mapping and rules.{' '}
        <strong>Normal access</strong> is for day-to-day permit work. People are never deleted: switch them off when they leave so old permits keep their names.
      </HelpNote>
      <SetupBar applied={scope} onApply={onScope} add={<AddButton label="Add Employee" onClick={() => setModal({})} />} />
      <SummaryCard
        excel="employees"
        rows={rows}
        rowKey={(e) => e.id}
        note={`${admins} admin${admins === 1 ? '' : 's'} · ${masters.employees.filter((e) => e.active).length} active`}
        columns={[
          sNoColumn(),
          { key: 'view', header: 'View Detail', render: (e) => <ViewDetailLink onClick={() => setView(e)} /> },
          {
            key: 'name',
            header: 'Employee',
            minWidth: 220,
            render: (e) => (
              <div>
                <div className="font-semibold text-ink">{e.name}</div>
                <div className="text-[0.8125rem] text-muted">
                  {e.employeeId}
                  {e.profileId && <span className="ml-2 rounded bg-lavender px-1.5 py-0.5 text-[0.6875rem] font-semibold text-navy">Demo profile</span>}
                </div>
              </div>
            ),
          },
          { key: 'des', header: 'Designation', minWidth: 170, render: (e) => e.designation },
          {
            key: 'contact',
            header: 'Contact',
            minWidth: 220,
            render: (e) => (
              <div className="text-[0.875rem]">
                <div>{e.mobile}</div>
                <div className="text-muted">{e.email}</div>
              </div>
            ),
          },
          { key: 'access', header: 'Access', render: (e) => <AccessBadge access={e.access} /> },
          {
            key: 'status',
            header: 'Status',
            render: (e) =>
              e.profileId ? (
                <Tooltip text="Demo profiles are always active.">
                  <Toggle checked disabled onChange={() => {}} label={`${e.name} active`} />
                </Tooltip>
              ) : (
                <Toggle
                  checked={e.active}
                  label={`${e.name} active`}
                  onChange={(v) => {
                    const next = masters.employees.map((x) => (x.id === e.id ? { ...x, active: v } : x))
                    const lock = adminLockoutError(next)
                    if (lock) return toast.error(lock)
                    updateMasters((m) => ({ ...m, employees: next }))
                    toast.success(`${e.name} marked ${v ? 'active' : 'inactive'}.`)
                  }}
                />
              ),
          },
          { key: 'act', header: 'Action', render: (e) => <EditLink onClick={() => setModal({ edit: e })} /> },
        ]}
      />
      {modal && <EmployeeModal editing={modal.edit} onClose={() => setModal(null)} />}
      {view && (
        <DetailModal
          title={view.name}
          onClose={() => setView(null)}
          rows={[
            ['Employee ID', view.employeeId],
            ['Designation', view.designation],
            ['Email ID', view.email],
            ['Mobile No', view.mobile],
            ['Access', view.access === 'admin' ? 'Admin: can open Setup' : 'Normal: permit work only'],
            ['Status', view.active ? 'Active' : 'Inactive'],
            ['Demo profile', view.profileId ? 'Yes, available in the profile switcher' : 'No'],
          ]}
        />
      )}
    </>
  )
}
