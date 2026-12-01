import type { Profile, ProfileId } from '../types'

export const PROFILES: Profile[] = [
  {
    id: 'ravi',
    name: 'Ravi Kumar',
    shortRole: 'FM Supervisor',
    employeeId: 'S00410023',
    email: 'ravi.kumar@democlient.com',
    mobile: '9840012345',
    canCreate: true,
  },
  {
    id: 'priya',
    name: 'Priya Menon',
    shortRole: 'Site FM Manager',
    employeeId: 'S00410007',
    email: 'priya.menon@democlient.com',
    mobile: '9840023456',
    canCreate: false,
  },
  {
    id: 'arjun',
    name: 'Arjun Rao',
    shortRole: 'HSE Officer',
    employeeId: 'S00410051',
    email: 'arjun.rao@democlient.com',
    mobile: '9840034567',
    canCreate: false,
  },
  {
    id: 'meena',
    name: 'Meena Iyer',
    shortRole: 'Shift Engineer',
    employeeId: 'S00410078',
    email: 'meena.iyer@democlient.com',
    mobile: '9840045678',
    canCreate: false,
  },
]

export const PROFILE_BY_ID: Record<ProfileId, Profile> = Object.fromEntries(
  PROFILES.map((p) => [p.id, p]),
) as Record<ProfileId, Profile>

export const profileName = (id: ProfileId) => PROFILE_BY_ID[id]?.name ?? id
export const profileLabel = (id: ProfileId) => {
  const p = PROFILE_BY_ID[id]
  return p ? `${p.name} (${p.shortRole})` : id
}
