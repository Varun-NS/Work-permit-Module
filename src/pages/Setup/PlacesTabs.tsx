/** Setup screens for Locations, Equipment and Vendors (the lists behind the Create Work Permit dropdowns). */
import { useMemo, useState } from 'react'
import { Boxes, MapPin, Truck } from 'lucide-react'
import type { Asset, LocationNode, Vendor } from '../../types'
import { Field, Input, Select } from '../../components/ui/Field'
import { Toggle } from '../../components/ui/misc'
import { toast } from '../../components/ui/Toast'
import { showSuccess } from '../../components/ui/SuccessDialog'
import { useStore } from '../../store/useStore'
import { equipmentAt, validateAsset, validateLocation, validateVendor, type AssetDraft, type LocationDraft, type VendorDraft } from '../../store/setupRules'
import { uid } from '../../lib/ids'
import { AddButton, DetailModal, EditLink, FormModal, HelpNote, SetupBar, StatusField, SummaryCard, ViewDetailLink, sNoColumn, useScoped, type SiteScope } from './common'

type TabProps = { scope: SiteScope; onScope: (s: SiteScope) => void }
const isActive = (x: { active?: boolean }) => x.active !== false
const uniq = (list: string[]) => [...new Set(list.filter(Boolean))].sort((a, b) => a.localeCompare(b))

/** Text input with suggestions from existing values (pick one or type a new one). */
function SuggestInput({ id, value, onChange, options, placeholder, invalid }: { id: string; value: string; onChange: (v: string) => void; options: string[]; placeholder: string; invalid?: boolean }) {
  return (
    <>
      <Input list={id} value={value} maxLength={40} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} invalid={invalid} autoComplete="off" />
      <datalist id={id}>
        {options.map((o) => (
          <option key={o} value={o} />
        ))}
      </datalist>
    </>
  )
}

// ---------------------------------------------------------------------------
// Locations
// ---------------------------------------------------------------------------

function LocationModal({ editing, onClose }: { editing?: LocationNode; onClose: () => void }) {
  const masters = useStore((s) => s.masters)
  const updateMasters = useStore((s) => s.updateMasters)
  const [d, setD] = useState<LocationDraft>(editing ? { block: editing.block, building: editing.building, floor: editing.floor, location: editing.location, active: isActive(editing) } : { block: 'NA', building: '', floor: '', location: '', active: true })
  const [tried, setTried] = useState(false)
  const errors = validateLocation(d, masters, editing?.id)
  const err = (k: keyof LocationDraft) => (tried ? errors[k] : undefined)
  const busy = editing && d.active === false ? equipmentAt(editing.id, masters) : []
  const block = busy.length ? `${busy.length} active equipment item${busy.length === 1 ? ' is' : 's are'} here (${busy.map((a) => a.name).join(', ')}). Move or deactivate ${busy.length === 1 ? 'it' : 'them'} first.` : undefined

  const save = () => {
    setTried(true)
    if (Object.keys(errors).length || block) return
    const clean: LocationDraft = { block: d.block.trim() || 'NA', building: d.building.trim(), floor: d.floor.trim(), location: d.location.trim().toUpperCase(), active: d.active }
    if (editing) updateMasters((m) => ({ ...m, locations: m.locations.map((x) => (x.id === editing.id ? { ...x, ...clean } : x)) }))
    else updateMasters((m) => ({ ...m, locations: [...m.locations, { id: uid('loc_'), ...clean }] }))
    onClose()
    showSuccess({
      title: 'Locations',
      message: editing ? 'Location updated successfully' : 'Location added successfully',
      detail: (
        <>
          <strong className="text-ink">{clean.location}</strong> · {clean.building} / {clean.floor}
          <br />
          It now appears under Building › Floor › Location on Create Work Permit and in Equipment.
        </>
      ),
    })
  }

  return (
    <FormModal title={editing ? 'Edit Location' : 'Add Location'} icon={<MapPin size={22} />} editing={!!editing} tried={tried} errorCount={Object.keys(errors).length} blockMessage={tried ? block : undefined} onSave={save} onClose={onClose}>
      <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
        <Field label="Building" required error={err('building')} hint="Pick an existing building or type a new one">
          <SuggestInput id="dl-building" value={d.building} onChange={(v) => setD({ ...d, building: v })} options={uniq(masters.locations.map((l) => l.building))} placeholder="e.g. Tower-3" invalid={!!err('building')} />
        </Field>
        <Field label="Floor" required error={err('floor')} hint="Pick or type, e.g. Ground Floor, 3rd Floor, Terrace">
          <SuggestInput
            id="dl-floor"
            value={d.floor}
            onChange={(v) => setD({ ...d, floor: v })}
            options={uniq(masters.locations.filter((l) => !d.building || l.building === d.building).map((l) => l.floor))}
            placeholder="e.g. 3rd Floor"
            invalid={!!err('floor')}
          />
        </Field>
        <Field label="Location / Room Code" required error={err('location')} hint="A short unique code people recognise">
          <Input value={d.location} maxLength={30} placeholder="e.g. T3-03-ELR-01" onChange={(e) => setD({ ...d, location: e.target.value })} invalid={!!err('location')} />
        </Field>
        <Field label="Block (optional)">
          <Input value={d.block} maxLength={20} placeholder="NA" onChange={(e) => setD({ ...d, block: e.target.value })} />
        </Field>
        <StatusField active={d.active !== false} onChange={(v) => setD({ ...d, active: v })} />
      </div>
    </FormModal>
  )
}

export function LocationsTab({ scope, onScope }: TabProps) {
  const masters = useStore((s) => s.masters)
  const permits = useStore((s) => s.permits)
  const updateMasters = useStore((s) => s.updateMasters)
  const [modal, setModal] = useState<{ edit?: LocationNode } | null>(null)
  const [view, setView] = useState<LocationNode | null>(null)
  const sorted = useMemo(() => [...masters.locations].sort((a, b) => a.building.localeCompare(b.building) || a.floor.localeCompare(b.floor) || a.location.localeCompare(b.location)), [masters.locations])
  const rows = useScoped(sorted, scope)
  const permitCount = (id: string) => permits.filter((p) => p.locationId === id).length

  return (
    <>
      <HelpNote examples={['Tower-2 › 2nd Floor › T2-02-4A-W-27', 'Utility Block › Terrace › UB-TR-CH-01']}>
        Where work can happen, in three levels: <strong>Building › Floor › Location (room or area code)</strong>. These fill the Building, Floor and Location dropdowns on Create
        Work Permit when "Space" is chosen, and are used to place Equipment. Add the building and floor by typing them the first time; after that they are offered as suggestions.
      </HelpNote>
      <SetupBar applied={scope} onApply={onScope} add={<AddButton label="Add Location" onClick={() => setModal({})} />} />
      <SummaryCard
        excel="locations"
        rows={rows}
        rowKey={(l) => l.id}
        note={`${uniq(masters.locations.map((l) => l.building)).length} buildings · ${masters.locations.filter(isActive).length} active locations`}
        columns={[
          sNoColumn(),
          { key: 'view', header: 'View Detail', render: (l) => <ViewDetailLink onClick={() => setView(l)} /> },
          { key: 'b', header: 'Building', minWidth: 140, render: (l) => l.building },
          { key: 'f', header: 'Floor', minWidth: 120, render: (l) => l.floor },
          { key: 'l', header: 'Location', minWidth: 160, render: (l) => <span className="font-semibold">{l.location}</span> },
          { key: 'eq', header: 'Equipment Here', minWidth: 180, render: (l) => masters.assets.filter((a) => a.locationId === l.id).map((a) => a.name).join(', ') || '-' },
          { key: 'p', header: 'Permits', render: (l) => permitCount(l.id) },
          {
            key: 'status',
            header: 'Status',
            render: (l) => (
              <Toggle
                checked={isActive(l)}
                label={`${l.location} active`}
                onChange={(v) => {
                  if (!v && equipmentAt(l.id, masters).length) return toast.error(`Equipment is installed at ${l.location}. Move or deactivate it first.`)
                  updateMasters((m) => ({ ...m, locations: m.locations.map((x) => (x.id === l.id ? { ...x, active: v } : x)) }))
                  toast.success(`${l.location} ${v ? 'activated' : 'deactivated'}.`)
                }}
              />
            ),
          },
          { key: 'act', header: 'Action', render: (l) => <EditLink onClick={() => setModal({ edit: l })} /> },
        ]}
      />
      {modal && <LocationModal editing={modal.edit} onClose={() => setModal(null)} />}
      {view && (
        <DetailModal
          title={`Location: ${view.location}`}
          onClose={() => setView(null)}
          rows={[
            ['Building', view.building],
            ['Floor', view.floor],
            ['Location code', view.location],
            ['Block', view.block],
            ['Equipment here', masters.assets.filter((a) => a.locationId === view.id).map((a) => a.name).join(', ') || '-'],
            ['Permits raised here', String(permitCount(view.id))],
            ['Status', isActive(view) ? 'Active' : 'Inactive'],
          ]}
        />
      )}
    </>
  )
}

// ---------------------------------------------------------------------------
// Equipment
// ---------------------------------------------------------------------------

function EquipmentModal({ editing, onClose }: { editing?: Asset; onClose: () => void }) {
  const masters = useStore((s) => s.masters)
  const updateMasters = useStore((s) => s.updateMasters)
  const [d, setD] = useState<AssetDraft>(editing ? { name: editing.name, category: editing.category, locationId: editing.locationId, active: isActive(editing) } : { name: '', category: '', locationId: '', active: true })
  const current = masters.locations.find((l) => l.id === d.locationId)
  const [building, setBuilding] = useState(current?.building ?? '')
  const [floor, setFloor] = useState(current?.floor ?? '')
  const [tried, setTried] = useState(false)
  const errors = validateAsset(d, masters, editing?.id)
  const err = (k: keyof AssetDraft) => (tried ? errors[k] : undefined)
  const usable = masters.locations.filter((l) => isActive(l) || l.id === d.locationId)
  const buildings = uniq(usable.map((l) => l.building))
  const floors = uniq(usable.filter((l) => l.building === building).map((l) => l.floor))
  const spots = usable.filter((l) => l.building === building && l.floor === floor)

  const save = () => {
    setTried(true)
    if (Object.keys(errors).length) return
    const clean: AssetDraft = { name: d.name.trim(), category: d.category.trim(), locationId: d.locationId, active: d.active }
    const loc = masters.locations.find((l) => l.id === clean.locationId)
    if (editing) updateMasters((m) => ({ ...m, assets: m.assets.map((x) => (x.id === editing.id ? { ...x, ...clean } : x)) }))
    else updateMasters((m) => ({ ...m, assets: [...m.assets, { id: uid('ast_'), ...clean }] }))
    onClose()
    showSuccess({
      title: 'Equipment',
      message: editing ? 'Equipment updated successfully' : 'Equipment added successfully',
      detail: (
        <>
          <strong className="text-ink">{clean.name}</strong> ({clean.category}) · {loc ? `${loc.building} / ${loc.floor} / ${loc.location}` : ''}
          <br />
          It now appears in the Equipment dropdown on Create Work Permit.
        </>
      ),
    })
  }

  return (
    <FormModal title={editing ? 'Edit Equipment' : 'Add Equipment'} icon={<Boxes size={22} />} editing={!!editing} tried={tried} errorCount={Object.keys(errors).length} onSave={save} onClose={onClose}>
      <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
        <Field label="Equipment Name" required error={err('name')} hint="The name technicians use, e.g. with its number">
          <Input autoFocus value={d.name} maxLength={50} placeholder="e.g. AHU-07" onChange={(e) => setD({ ...d, name: e.target.value })} invalid={!!err('name')} />
        </Field>
        <Field label="Category" required error={err('category')} hint="Pick an existing category or type a new one">
          <SuggestInput id="dl-category" value={d.category} onChange={(v) => setD({ ...d, category: v })} options={uniq(masters.assets.map((a) => a.category))} placeholder="e.g. HVAC" invalid={!!err('category')} />
        </Field>
        <Field label="Building" required>
          <Select
            value={building}
            onChange={(e) => {
              setBuilding(e.target.value)
              setFloor('')
              setD({ ...d, locationId: '' })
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
              setD({ ...d, locationId: '' })
            }}
            options={floors.map((f) => ({ value: f, label: f }))}
            invalid={!!err('locationId') && !!building && !floor}
          />
        </Field>
        <Field label="Location" required error={err('locationId')} hint={usable.length === 0 ? 'Add a location in the Locations tab first' : undefined}>
          <Select value={d.locationId} disabled={!floor} onChange={(e) => setD({ ...d, locationId: e.target.value })} options={spots.map((l) => ({ value: l.id, label: l.location }))} invalid={!!err('locationId')} />
        </Field>
        <StatusField active={d.active !== false} onChange={(v) => setD({ ...d, active: v })} />
      </div>
    </FormModal>
  )
}

export function EquipmentTab({ scope, onScope }: TabProps) {
  const masters = useStore((s) => s.masters)
  const permits = useStore((s) => s.permits)
  const updateMasters = useStore((s) => s.updateMasters)
  const [modal, setModal] = useState<{ edit?: Asset } | null>(null)
  const [view, setView] = useState<Asset | null>(null)
  const rows = useScoped(useMemo(() => [...masters.assets].sort((a, b) => a.name.localeCompare(b.name)), [masters.assets]), scope)
  const loc = (id: string) => masters.locations.find((l) => l.id === id)
  const permitCount = (id: string) => permits.filter((p) => p.assetId === id).length

  return (
    <>
      <HelpNote examples={['DG Set 3 (Power)', 'AHU-07 (HVAC)', 'Fire Pump 2 (Fire Fighting)']}>
        The machines and assets people raise permits for. Each one has a <strong>category</strong> and sits in a <strong>location</strong> (add locations first in the Locations
        tab). They appear in the <strong>Equipment</strong> dropdown on Create Work Permit, and the Work Location fills in automatically.
      </HelpNote>
      <SetupBar applied={scope} onApply={onScope} add={<AddButton label="Add Equipment" onClick={() => setModal({})} />} />
      <SummaryCard
        excel="equipment"
        rows={rows}
        rowKey={(a) => a.id}
        note={`${masters.assets.filter(isActive).length} active · ${uniq(masters.assets.map((a) => a.category)).length} categories`}
        columns={[
          sNoColumn(),
          { key: 'view', header: 'View Detail', render: (a) => <ViewDetailLink onClick={() => setView(a)} /> },
          { key: 'name', header: 'Equipment', minWidth: 160, render: (a) => <span className="font-semibold">{a.name}</span> },
          { key: 'cat', header: 'Category', minWidth: 140, render: (a) => a.category },
          {
            key: 'loc',
            header: 'Location',
            minWidth: 240,
            render: (a) => {
              const l = loc(a.locationId)
              return l ? `${l.building} / ${l.floor} / ${l.location}` : '-'
            },
          },
          { key: 'p', header: 'Permits', render: (a) => permitCount(a.id) },
          {
            key: 'status',
            header: 'Status',
            render: (a) => (
              <Toggle
                checked={isActive(a)}
                label={`${a.name} active`}
                onChange={(v) => {
                  updateMasters((m) => ({ ...m, assets: m.assets.map((x) => (x.id === a.id ? { ...x, active: v } : x)) }))
                  toast.success(`${a.name} ${v ? 'activated' : 'deactivated'}.`)
                }}
              />
            ),
          },
          { key: 'act', header: 'Action', render: (a) => <EditLink onClick={() => setModal({ edit: a })} /> },
        ]}
      />
      {modal && <EquipmentModal editing={modal.edit} onClose={() => setModal(null)} />}
      {view && (
        <DetailModal
          title={`Equipment: ${view.name}`}
          onClose={() => setView(null)}
          rows={[
            ['Equipment', view.name],
            ['Category', view.category],
            ['Location', (() => {
              const l = loc(view.locationId)
              return l ? `${l.building} / ${l.floor} / ${l.location}` : '-'
            })()],
            ['Permits raised', String(permitCount(view.id))],
            ['Status', isActive(view) ? 'Active' : 'Inactive'],
          ]}
        />
      )}
    </>
  )
}

// ---------------------------------------------------------------------------
// Vendors
// ---------------------------------------------------------------------------

function VendorModal({ editing, onClose }: { editing?: Vendor; onClose: () => void }) {
  const masters = useStore((s) => s.masters)
  const updateMasters = useStore((s) => s.updateMasters)
  const [d, setD] = useState<VendorDraft>(editing ? { name: editing.name, contactPerson: editing.contactPerson, mobile: editing.mobile, active: editing.active } : { name: '', contactPerson: '', mobile: '', active: true })
  const [tried, setTried] = useState(false)
  const errors = validateVendor(d, masters, editing?.id)
  const err = (k: keyof VendorDraft) => (tried ? errors[k] : undefined)

  const save = () => {
    setTried(true)
    if (Object.keys(errors).length) return
    const clean: VendorDraft = { name: d.name.trim(), contactPerson: d.contactPerson.trim(), mobile: d.mobile.trim(), active: d.active }
    if (editing) updateMasters((m) => ({ ...m, vendors: m.vendors.map((x) => (x.id === editing.id ? { ...x, ...clean } : x)) }))
    else updateMasters((m) => ({ ...m, vendors: [...m.vendors, { id: uid('ven_'), ...clean }] }))
    onClose()
    showSuccess({
      title: 'Vendors',
      message: editing ? 'Vendor updated successfully' : 'Vendor added successfully',
      detail: (
        <>
          <strong className="text-ink">{clean.name}</strong> · {clean.contactPerson}, {clean.mobile}
          <br />
          It now appears in the Vendor dropdown on Create Work Permit (the contact fills in automatically).
        </>
      ),
    })
  }

  return (
    <FormModal title={editing ? 'Edit Vendor' : 'Add Vendor'} icon={<Truck size={22} />} editing={!!editing} tried={tried} errorCount={Object.keys(errors).length} onSave={save} onClose={onClose}>
      <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
        <Field label="Vendor Name" required error={err('name')}>
          <Input autoFocus value={d.name} maxLength={60} placeholder="e.g. Shield Fire Systems" onChange={(e) => setD({ ...d, name: e.target.value })} invalid={!!err('name')} />
        </Field>
        <Field label="Contact Person" required error={err('contactPerson')} hint="The vendor's supervisor on site">
          <Input value={d.contactPerson} maxLength={50} placeholder="e.g. Ramesh Kumar" onChange={(e) => setD({ ...d, contactPerson: e.target.value })} invalid={!!err('contactPerson')} />
        </Field>
        <Field label="Contact Mobile" required error={err('mobile')}>
          <Input inputMode="numeric" maxLength={10} value={d.mobile} placeholder="10-digit mobile number" onChange={(e) => setD({ ...d, mobile: e.target.value.replace(/\D/g, '') })} invalid={!!err('mobile')} />
        </Field>
        <StatusField active={d.active} onChange={(v) => setD({ ...d, active: v })} />
      </div>
    </FormModal>
  )
}

export function VendorsTab({ scope, onScope }: TabProps) {
  const masters = useStore((s) => s.masters)
  const permits = useStore((s) => s.permits)
  const updateMasters = useStore((s) => s.updateMasters)
  const [modal, setModal] = useState<{ edit?: Vendor } | null>(null)
  const [view, setView] = useState<Vendor | null>(null)
  const rows = useScoped(useMemo(() => [...masters.vendors].sort((a, b) => a.name.localeCompare(b.name)), [masters.vendors]), scope)
  const permitCount = (id: string) => permits.filter((p) => p.vendorId === id).length

  return (
    <>
      <HelpNote examples={['Coolair HVAC Services', 'Spark Electricals']}>
        Contractors who carry out the work. When a vendor is picked on Create Work Permit, its <strong>contact person</strong> and <strong>mobile</strong> fill in automatically (they
        can still be changed on the permit).
      </HelpNote>
      <SetupBar applied={scope} onApply={onScope} add={<AddButton label="Add Vendor" onClick={() => setModal({})} />} />
      <SummaryCard
        excel="vendors"
        rows={rows}
        rowKey={(v) => v.id}
        note={`${masters.vendors.filter((v) => v.active).length} active`}
        columns={[
          sNoColumn(),
          { key: 'view', header: 'View Detail', render: (v) => <ViewDetailLink onClick={() => setView(v)} /> },
          { key: 'name', header: 'Vendor', minWidth: 200, render: (v) => <span className="font-semibold">{v.name}</span> },
          { key: 'c', header: 'Contact Person', minWidth: 160, render: (v) => v.contactPerson },
          { key: 'm', header: 'Mobile', minWidth: 130, render: (v) => v.mobile },
          { key: 'p', header: 'Permits', render: (v) => permitCount(v.id) },
          {
            key: 'status',
            header: 'Status',
            render: (v) => (
              <Toggle
                checked={v.active}
                label={`${v.name} active`}
                onChange={(on) => {
                  updateMasters((m) => ({ ...m, vendors: m.vendors.map((x) => (x.id === v.id ? { ...x, active: on } : x)) }))
                  toast.success(`${v.name} ${on ? 'activated' : 'deactivated'}.`)
                }}
              />
            ),
          },
          { key: 'act', header: 'Action', render: (v) => <EditLink onClick={() => setModal({ edit: v })} /> },
        ]}
      />
      {modal && <VendorModal editing={modal.edit} onClose={() => setModal(null)} />}
      {view && (
        <DetailModal
          title={`Vendor: ${view.name}`}
          onClose={() => setView(null)}
          rows={[
            ['Vendor', view.name],
            ['Contact Person', view.contactPerson],
            ['Mobile', view.mobile],
            ['Permits', String(permitCount(view.id))],
            ['Status', view.active ? 'Active' : 'Inactive'],
          ]}
        />
      )}
    </>
  )
}
