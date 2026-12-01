import {
  BarChart3,
  Boxes,
  Briefcase,
  ClipboardList,
  Clock,
  FilePlus2,
  ListChecks,
  MapPin,
  ShieldCheck,
  SlidersHorizontal,
  Truck,
  Users,
  Workflow,
  Wrench,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
}

export const WORK_PERMIT_NAV: NavItem[] = [
  { to: '/work-permits', label: 'Work Permit', icon: ClipboardList },
  { to: '/work-permits/new', label: 'Create Work Permit', icon: FilePlus2 },
  { to: '/insights', label: 'Insights', icon: BarChart3 },
  { to: '/my-work-area', label: 'My Work Area', icon: Briefcase },
]

export type SetupTab =
  | 'employees'
  | 'mapping'
  | 'permit-type'
  | 'checklist'
  | 'type-of-work'
  | 'locations'
  | 'equipment'
  | 'vendors'
  | 'time-rules'
  | 'fields'

export interface SetupItem {
  tab: SetupTab
  label: string
  icon: LucideIcon
}

/** Admin-only Setup screens: the same list and order in the left menu and the Setup tab bar. */
export const SETUP_NAV: SetupItem[] = [
  { tab: 'employees', label: 'Employees & Access', icon: Users },
  { tab: 'mapping', label: 'Approval Mapping', icon: Workflow },
  { tab: 'permit-type', label: 'Nature of Work', icon: ShieldCheck },
  { tab: 'checklist', label: 'Checklists', icon: ListChecks },
  { tab: 'type-of-work', label: 'Type of Work', icon: Wrench },
  { tab: 'locations', label: 'Locations', icon: MapPin },
  { tab: 'equipment', label: 'Equipment', icon: Boxes },
  { tab: 'vendors', label: 'Vendors', icon: Truck },
  { tab: 'time-rules', label: 'Time Rules', icon: Clock },
  { tab: 'fields', label: 'Field Configuration', icon: SlidersHorizontal },
]
