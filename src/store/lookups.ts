import { useMemo } from 'react'
import type { Asset, LocationNode, PermitType, TypeOfWork, Vendor, WorkPermit } from '../types'
import type { Masters } from './permitDraft'
import { useStore } from './useStore'

export interface Lookups {
  permitType: (id: string) => PermitType | undefined
  typeOfWork: (id: string) => TypeOfWork | undefined
  vendor: (id: string) => Vendor | undefined
  asset: (id?: string) => Asset | undefined
  location: (id: string) => LocationNode | undefined
  /** "Tower-2 / 2nd Floor / T2-02-4A-W-27" */
  workLocation: (locationId: string) => string
  /** Asset name for equipment permits, location code for space permits. */
  assetOrSpace: (p: WorkPermit) => string
  siteLabel: string
}

export function makeLookups(m: Masters): Lookups {
  const by = <T extends { id: string }>(list: T[]) => {
    const map = new Map(list.map((x) => [x.id, x]))
    return (id?: string) => (id ? map.get(id) : undefined)
  }
  const location = by(m.locations)
  const asset = by(m.assets)
  const workLocation = (id: string) => {
    const l = location(id)
    return l ? `${l.building} / ${l.floor} / ${l.location}` : '-'
  }
  return {
    permitType: by(m.permitTypes),
    typeOfWork: by(m.typesOfWork),
    vendor: by(m.vendors),
    asset,
    location: (id: string) => location(id),
    workLocation,
    assetOrSpace: (p) => (p.assetType === 'Equipment' ? asset(p.assetId)?.name ?? '-' : location(p.locationId)?.location ?? '-'),
    siteLabel: `${m.site.code} - ${m.site.name}`,
  }
}

export function useLookups(): Lookups {
  const masters = useStore((s) => s.masters)
  return useMemo(() => makeLookups(masters), [masters])
}
