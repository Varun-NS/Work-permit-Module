import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { Lock } from 'lucide-react'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/misc'
import { Tabs } from '../../components/ui/Tabs'
import { SETUP_NAV, type SetupTab } from '../../components/layout/nav'
import { useMe, useStore } from '../../store/useStore'
import { isAdminProfile, useIsAdmin } from '../../store/access'
import { PROFILES } from '../../data/profiles'
import type { SiteScope } from './common'
import { EmployeesTab } from './EmployeesTab'
import { PermitTypeTab } from './PermitTypeTab'
import { ChecklistMasterTab } from './ChecklistMasterTab'
import { ApprovalMappingTab } from './ApprovalMappingTab'
import { TypeOfWorkTab } from './TypeOfWorkTab'
import { EquipmentTab, LocationsTab, VendorsTab } from './PlacesTabs'
import { FieldConfigTab, TimeRulesTab } from './SettingsTabs'

export default function Setup() {
  const me = useMe()
  const isAdmin = useIsAdmin()
  const masters = useStore((s) => s.masters)
  const setProfile = useStore((s) => s.setProfile)
  const group = masters.site.group
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const requested = params.get('tab') as SetupTab | null
  const tab: SetupTab = SETUP_NAV.find((n) => n.tab === requested)?.tab ?? SETUP_NAV[0].tab
  const [scope, setScope] = useState<SiteScope>({ group, site: '' })
  const open = (t: SetupTab) => setParams({ tab: t })

  if (!isAdmin) {
    const admins = PROFILES.filter((p) => isAdminProfile(p.id, masters))
    return (
      <div>
        <h1 className="mb-6 text-title text-navy">Work Permit Management Setups</h1>
        <Card>
          <EmptyState icon={<Lock size={36} />} title="Setup needs Admin access">
            {me.name} has Normal access, which covers all permit work but not Setup. An admin can change this in Setup › Employees & Access.
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Button variant="secondary" size="sm" onClick={() => navigate('/work-permits')}>
                Back to permits
              </Button>
              {admins.map((a) => (
                <Button key={a.id} size="sm" onClick={() => setProfile(a.id)}>
                  Switch to {a.name}
                </Button>
              ))}
            </div>
          </EmptyState>
        </Card>
      </div>
    )
  }

  const props = { scope, onScope: setScope }
  return (
    <div>
      <h1 className="mb-5 text-title text-navy">Work Permit Management Setups</h1>
      <Tabs wrap tabs={SETUP_NAV.map((n) => ({ key: n.tab, label: n.label }))} active={tab} onChange={(k) => open(k as SetupTab)} />
      {tab === 'employees' && <EmployeesTab {...props} />}
      {tab === 'permit-type' && <PermitTypeTab {...props} />}
      {tab === 'checklist' && <ChecklistMasterTab {...props} />}
      {tab === 'mapping' && <ApprovalMappingTab {...props} />}
      {tab === 'type-of-work' && <TypeOfWorkTab {...props} />}
      {tab === 'locations' && <LocationsTab {...props} />}
      {tab === 'equipment' && <EquipmentTab {...props} />}
      {tab === 'vendors' && <VendorsTab {...props} />}
      {tab === 'time-rules' && <TimeRulesTab {...props} />}
      {tab === 'fields' && <FieldConfigTab {...props} />}
    </div>
  )
}
