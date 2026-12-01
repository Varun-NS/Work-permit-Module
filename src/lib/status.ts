import type { PermitStatus } from '../types'

export const ALL_STATUSES: PermitStatus[] = [
  'Requested',
  'Approved',
  'Prepared',
  'Issued',
  'Validated',
  'Work In Progress',
  'Pending Review',
  'Closed',
  'Rejected',
  'Cancelled',
  'Suspended',
  'Expired',
]

/** text = coloured status text under IDs; bg/fg = badge on the detail header */
export const STATUS_STYLE: Record<PermitStatus, { text: string; bg: string; fg: string }> = {
  Requested: { text: '#1E6FD9', bg: '#1E88E5', fg: '#fff' },
  Approved: { text: '#C77700', bg: '#F5A623', fg: '#fff' },
  Prepared: { text: '#00897B', bg: '#00897B', fg: '#fff' },
  Issued: { text: '#3F51B5', bg: '#3F51B5', fg: '#fff' },
  Validated: { text: '#3BA935', bg: '#43A047', fg: '#fff' },
  'Work In Progress': { text: '#0D63C9', bg: '#0D63C9', fg: '#fff' },
  'Pending Review': { text: '#7B3FB8', bg: '#8E44C9', fg: '#fff' },
  Closed: { text: '#6B6B6B', bg: '#757575', fg: '#fff' },
  Rejected: { text: '#D32F2F', bg: '#E53935', fg: '#fff' },
  Cancelled: { text: '#9A9AA5', bg: '#CFCFD6', fg: '#3d3d48' },
  Suspended: { text: '#E66A00', bg: '#F57C00', fg: '#fff' },
  Expired: { text: '#9B1C1C', bg: '#8E1B1B', fg: '#fff' },
}

export const TERMINAL_STATUSES: PermitStatus[] = ['Closed', 'Rejected', 'Cancelled', 'Expired']
