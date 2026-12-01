/** Access level and role labels for demo profiles, derived from the employee directory and Approval Mapping. */
import type { ProfileId } from '../types'
import type { Masters } from './permitDraft'
import { PROFILE_BY_ID } from '../data/profiles'
import { SLOT_LABEL } from './lifecycle'
import { useStore } from './useStore'

export function employeeFor(id: ProfileId, m: Masters) {
  return m.employees.find((e) => e.profileId === id)
}

/** Admin access = can open Setup. */
export function isAdminProfile(id: ProfileId, m: Masters): boolean {
  const e = employeeFor(id, m)
  return !!e && e.active && e.access === 'admin'
}

/** "Site FM Manager (Approver, Reviewer, Admin)" built from mappings + access. */
export function roleLabelFor(id: ProfileId, m: Masters): string {
  const p = PROFILE_BY_ID[id]
  const parts: string[] = []
  if (p.canCreate) parts.push(SLOT_LABEL.requester)
  for (const slot of ['approver', 'reviewer', 'issuer', 'validator'] as const) if (m.mappings.some((x) => x.active && x[slot] === id)) parts.push(SLOT_LABEL[slot])
  if (isAdminProfile(id, m)) parts.push('Admin')
  return parts.length ? `${p.shortRole} (${parts.join(', ')})` : p.shortRole
}

export const useIsAdmin = (id?: ProfileId) => {
  const current = useStore((s) => s.profileId)
  return useStore((s) => isAdminProfile(id ?? current, s.masters))
}

export const useRoleLabel = (id?: ProfileId) => {
  const current = useStore((s) => s.profileId)
  return useStore((s) => roleLabelFor(id ?? current, s.masters))
}
