/**
 * Demo QR stickers on equipment (proposed feature, sample data only).
 * A scanned code identifies the equipment and its maintenance vendor; the permit form fills
 * Equipment, Work Location and Vendor from it. Vendor contact person and mobile are left for the user.
 */
import type { PermitDraft, Masters } from '../store/permitDraft'

export interface QrTag {
  code: string
  assetId: string
  /** Maintenance (AMC) vendor of the equipment */
  vendorId: string
}

export const QR_TAGS: QrTag[] = [
  { code: 'SC-EQ-DG2-0412', assetId: 'ast_dg2', vendorId: 'ven_spark' },
  { code: 'SC-EQ-AHU3-0518', assetId: 'ast_ahu3', vendorId: 'ven_coolair' },
  { code: 'SC-EQ-LTB-0233', assetId: 'ast_ltb', vendorId: 'ven_spark' },
  { code: 'SC-EQ-CH1-0107', assetId: 'ast_ch1', vendorId: 'ven_coolair' },
  { code: 'SC-EQ-LFT4-0644', assetId: 'ast_lift4', vendorId: 'ven_safelift' },
  { code: 'SC-EQ-FP-0091', assetId: 'ast_fp', vendorId: 'ven_spark' },
]

export const qrTag = (code: string | null | undefined) => QR_TAGS.find((t) => t.code === code)

const LAST_KEY = 'wp-last-qr'

/** The demo "camera" picks the next sticker each time (only equipment that is active in Setup). */
export function nextDemoTag(m: Masters): QrTag | null {
  const usable = QR_TAGS.filter((t) => m.assets.some((a) => a.id === t.assetId && a.active !== false))
  if (!usable.length) return null
  let i = 0
  try {
    i = (Number(sessionStorage.getItem(LAST_KEY) ?? -1) + 1) % usable.length
    sessionStorage.setItem(LAST_KEY, String(i))
  } catch {
    /* private mode: always the first */
  }
  return usable[i]
}

export interface QrFill {
  draft: PermitDraft
  /** Field names that were filled, for the notice */
  filled: string[]
  /** Problems, e.g. the vendor is inactive */
  warnings: string[]
}

/** Apply a scanned tag to a draft: Equipment, Work Location and Vendor name. Contact person and mobile are cleared for the user to enter. */
export function applyQrTag(d: PermitDraft, tag: QrTag, m: Masters): QrFill {
  const asset = m.assets.find((a) => a.id === tag.assetId && a.active !== false)
  const vendor = m.vendors.find((v) => v.id === tag.vendorId)
  const warnings: string[] = []
  const filled: string[] = []
  let next: PermitDraft = { ...d }
  if (asset) {
    next = { ...next, assetType: 'Equipment', assetId: asset.id, locationId: asset.locationId }
    filled.push('Equipment', 'Work Location')
  } else warnings.push('The equipment on this QR is not active in Setup.')
  if (vendor?.active) {
    next = { ...next, vendorId: vendor.id, vendorContact: '', vendorMobile: '' }
    filled.push('Vendor')
  } else warnings.push('The vendor on this QR is inactive; choose a vendor.')
  return { draft: next, filled, warnings }
}
