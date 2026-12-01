import { NavLink, useLocation } from 'react-router'
import { HomeIcon } from './HomeIcon'
import { Settings } from 'lucide-react'
import { WORK_PERMIT_NAV } from './nav'
import { useStartCreate } from '../permit/QrScan'
import { useStore } from '../../store/useStore'
import { useIsAdmin } from '../../store/access'
import { isWaitingFor } from '../../store/lifecycle'

/** Overlay drawer opened by the hamburger (matches the SoCampus Helpdesk drawer). */
export function Drawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const profileId = useStore((s) => s.profileId)
  const isAdmin = useIsAdmin()
  const qrCreate = useStore((s) => s.settings.features.qrCreate)
  const startCreate = useStartCreate()
  // Same number as the Approvals bell: permits whose next step belongs to this profile.
  const waiting = useStore((s) => s.permits.filter((p) => isWaitingFor(p, profileId)).length)
  const { pathname } = useLocation()
  if (!open) return null

  const isActive = (to: string) =>
    to === '/work-permits'
      ? pathname === '/work-permits' || (/^\/work-permits\/[^/]+/.test(pathname) && pathname !== '/work-permits/new')
      : pathname === to || pathname.startsWith(to + '/')

  const itemCls = (active: boolean) =>
    `flex h-[2.875rem] items-center gap-3.5 border-b border-line pl-[4rem] pr-4 text-[0.9375rem] text-ink ${active ? 'bg-menu-active' : 'hover:bg-page'}`
  const iconCls = 'flex h-[1.5rem] w-[1.5rem] shrink-0 items-center justify-center rounded-full border border-[#e8c66a] bg-[#FFF6DC] text-[#b38600]'

  return (
    <div className="no-print fixed inset-0 top-header z-40" onClick={onClose}>
      <aside
        className="wp-drawer-in h-full w-[16.25rem] overflow-y-auto border-r border-line bg-white shadow-[4px_0_16px_rgba(0,0,0,0.06)] sm:w-[17.5rem]"
        onClick={(e) => e.stopPropagation()}
      >
        <NavLink to="/" onClick={onClose} className="flex h-[4rem] items-center gap-5 border-b border-line px-5 text-[1rem] text-ink hover:bg-page">
          <HomeIcon size={22} className="text-[#3b3b4a]" />
          Home
        </NavLink>
        <div className="flex h-[3.25rem] items-center border-b border-line pl-[4.25rem] text-[1rem] font-semibold text-ink">Work Permit</div>
        {WORK_PERMIT_NAV.map((n) => {
          const Icon = n.icon
          return (
            <NavLink
              key={n.to}
              to={n.to}
              onClick={(e) => {
                onClose()
                if (n.to === '/work-permits/new' && qrCreate) {
                  e.preventDefault()
                  startCreate()
                }
              }}
              className={itemCls(isActive(n.to))}
            >
              <span className={iconCls}>
                <Icon size={13} strokeWidth={2.2} />
              </span>
              {n.label}
              {n.to === '/my-work-area' && waiting > 0 && (
                <span
                  className="ml-auto flex h-6 min-w-6 items-center justify-center rounded-full bg-logo-red px-1.5 text-[0.75rem] font-bold text-white"
                  title={`${waiting} permit${waiting === 1 ? '' : 's'} waiting for your action`}
                  aria-label={`${waiting} permits waiting for your action`}
                >
                  {waiting}
                </span>
              )}
            </NavLink>
          )
        })}

        {isAdmin && (
          <NavLink to="/setup" onClick={onClose} className={itemCls(pathname === '/setup')}>
            <span className={iconCls}>
              <Settings size={13} strokeWidth={2.2} />
            </span>
            Setup
            <span className="ml-auto rounded-full bg-[#EDE7F6] px-2 py-0.5 text-[0.6875rem] font-bold uppercase tracking-wide text-[#5E35B1]">Admin</span>
          </NavLink>
        )}
      </aside>
    </div>
  )
}
